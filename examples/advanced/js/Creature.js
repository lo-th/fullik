import * as UIL from 'uil';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import * as FIK from '../../../src/FIK.module.js';
import { Pool } from '../../../libs/3TH/Pool.js';
import { CustomSkeletonHelper } from '../../../libs/3TH/CustomSkeletonHelper.js';
import { DinoProceduralLocomotion } from '../../../libs/3TH/DinoProceduralLocomotion.js';
import { Ui } from '../../Ui.js'

const torad = Math.PI / 180;
const todeg = 180 / Math.PI;

const raycaster = new THREE.Raycaster();
const downDir = new THREE.Vector3( 0, -1, 0 );
const rayOrigin = new THREE.Vector3();

// 1. Scène, caméra et rendu
const scene = new THREE.Scene();
scene.background = new THREE.Color( 0x161a1e );

const camera = new THREE.PerspectiveCamera( 45, window.innerWidth / window.innerHeight, 0.1, 100 );
camera.position.set( 2.6, 1.8, 3.2 );

const renderer = new THREE.WebGLRenderer( { antialias: true } );
renderer.setSize( window.innerWidth, window.innerHeight );
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1;
document.body.appendChild( renderer.domElement );

const orbit = new OrbitControls( camera, renderer.domElement );
orbit.target.set( 0, 1.0, 0 );
orbit.update();

const transform = new TransformControls( camera, renderer.domElement );
scene.add( transform.getHelper() );

window.addEventListener( 'keydown', ( e ) => {
const key = e.key.toLowerCase();
	if ( key === 'w' ) {
		transform.setMode( 'translate' );
		transform.setSpace( 'world' ); // Déplacement en repère monde
	}
	if ( key === 'e' ) {
		transform.setMode( 'rotate' );
		transform.setSpace( 'local' ); // Rotation en repère local de la pince !
	}
} );

// Lumières
scene.add( new THREE.HemisphereLight( 0xffffff, 0x334455, 0.9 ) );
const dirLight = new THREE.DirectionalLight( 0xffffff, 2 );
dirLight.position.set( 3, 6, 4 );
dirLight.castShadow = true;
scene.add( dirLight );

const pmremGenerator = new THREE.PMREMGenerator( renderer );
scene.environment = pmremGenerator.fromScene( new RoomEnvironment(), 0.01 ).texture;
scene.environmentIntensity = 0.5

const ui = new Ui( null, 'creature', 'ADV' );

// 2. Terrain de test (sol + marche + plan incliné pour FootPlacement)
const colliders = [];

const floorMat = new THREE.MeshStandardMaterial( { color: 0x161a1e, roughness: 0.8 } );

/*const ground = new THREE.Mesh( new THREE.PlaneGeometry( 8, 8 ), floorMat );
ground.rotation.x = -Math.PI*0.5;
ground.position.y = -1;
ground.receiveShadow = true;
scene.add( ground );
colliders.push( ground );**/

function getGroundHeight( worldX, worldZ, fallbackY = 0 ) {
	rayOrigin.set( worldX, 5.0, worldZ );
	raycaster.set( rayOrigin, downDir );
	const hits = raycaster.intersectObjects( colliders, false );
	return hits.length > 0 ? hits[ 0 ].point.y : fallbackY;
}


// deco

const deco = await Pool.load_GLTF( '../assets/models/decor.glb' );
Pool.Tools.addShadow( deco );
scene.add( deco );

deco.traverse((child) => {
	if (child.isMesh){
		child.material = floorMat
		colliders.push( child )
	}
});/**/


// character

const model = await Pool.load_GLTF( '../assets/models/Suchomimus.glb' );
Pool.Tools.addShadow( model );
scene.add( model );

model.scale.set(4,4,4);

const skeletonHelper = new CustomSkeletonHelper(model, 0.02, 0.03);
scene.add( skeletonHelper );
skeletonHelper.visible = false

let skeleton
const bones = {}
const boneList = []

model.traverse((child) => {
	if (child.isMesh){

		const mat = child.material;
		mat.normalScale.set(3,-3)
		/*child.material = new THREE.MeshStandardMaterial({
			//map:old.map,
			roughness:0.1,
			alphaTest:0.5
		})*/

		skeleton = child.skeleton
		
	}
    if (child.isBone){
        child.initialQuaternion = child.quaternion.clone();
        child.initialPosition = child.position.clone();
   	    bones[child.name] = child;
   	    boneList.push(child.name)
    }
});

const jawBone = model.getObjectByName( 'Dino_Head_mouth' );
const tongueRoot = model.getObjectByName( 'Dino_Tongue1' );
if ( jawBone && tongueRoot && tongueRoot.parent !== jawBone ) {
	jawBone.attach( tongueRoot ); // Conserve sa position monde exacte tout en suivant la mâchoire
}

/*const jawBone = model.getObjectByName( 'Dino_Head_mouth' );
if ( jawBone ) {
	jawBone.rotation.y -= 0.45; // Teste += 0.45 ou -= 0.45 selon l'axe local de la mâchoire
}*/


////////////////////////

const dinoIK = new FIK.CreatureIK( {

	model: model,
	skeleton: skeleton,
	scene: scene,
	chains: {
		neck: {
			start: 'Dino_Neck1',
			end: 'Dino_Head',
			followBone: false,
			targetOffset: [ 0, 0, 0.35 ],
			damping: 0.08,
			spring: { stiffness: 90, damping: 14 }// Réactif, suit le corps sans traîner
		},
		leftLeg: {
			start: 'Dino_LLeg1',
			end: 'Dino_LLegPalm',
			//lockEndRotation: true,
			poleOffset: [ 0, 0, 0.5 ]
		},
		rightLeg: {
			start: 'Dino_RLeg1',
			end: 'Dino_RLegPalm',
			//lockEndRotation: true,
			poleOffset: [ 0, 0, 0.5 ]
		},
		leftArm: {
			start: 'Dino_LArm1',
			end: 'Dino_LArmPalm',
			targetOffset: [ 0.05, 0.3, -0.2 ],
			poleOffset: [ 0, 0, -0.3 ]
			//poleOffset: [ 0, 0, -0.3 ]
		},
		rightArm: {
			start: 'Dino_RArm1',
			end: 'Dino_RArmPalm',
			targetOffset: [ -0.05, 0.3, -0.2 ],
			poleOffset: [ 0, 0, -0.3 ]
		}
	},
	wiggleChains: {
		// 1. Colonne dorsale : ferme et amortie (critique ~ 2 * sqrt(220) ≈ 30)
		spine: {
			name:'spine',
			root: 'Dino_Spine1',
			bones: [ 'Dino_Spine1', 'Dino_Spine2', 'Dino_Spine3', 'Dino_Ribcage' ],
			additive: true,
			stiffness: 240,
			stiffnessEnd: 180,
			damping: 26,
			dampingEnd: 22,
			maxAngle: 0.03
		},

		// 2. Cou : souple, légèrement sous-amorti pour un rebond naturel
		necked: {
			name:'neck',
			root: 'Dino_Neck1',
			bones: [
				'Dino_Neck1', 'Dino_Neck2', 'Dino_Neck3', 'Dino_Neck4',
				'Dino_Neck5', 'Dino_Neck6', 'Dino_Neck7'
			],
			additive: true,
			stiffness: 160,
			stiffnessEnd: 60,//95,
			damping: 18,
			dampingEnd: 13,
			maxAngle: 0.02
		},

		// 3. Queue : onde lourde qui se propage naturellement sur 12 segments
		tail: {
			name:'tail',
			root: 'Dino_Tail01',
			bones: [
				'Dino_Tail01', 'Dino_Tail02', 'Dino_Tail03', 'Dino_Tail04',
				'Dino_Tail05', 'Dino_Tail06', 'Dino_Tail07', 'Dino_Tail08',
				'Dino_Tail09', 'Dino_Tail10', 'Dino_Tail11', 'Dino_Tail12'
			],
			stiffness: 150,
			stiffnessEnd: 55,
			damping: 18,
			dampingEnd: 10,
			maxAngle: 0.75
		},

		// 4. Langue : bien amortie dans la gueule
		tongue: {
			name:'tongue',
			root: 'Dino_Tongue1',
			bones: [
				'Dino_Tongue1', 'Dino_Tongue2', 'Dino_Tongue3', 'Dino_Tongue4',
				'Dino_Tongue5', 'Dino_Tongue6', 'Dino_Tongue7', 'Dino_Tongue8'
			],
			stiffness: 320,
			stiffnessEnd: 220,
			damping: 32,
			dampingEnd: 26,
			maxAngle: 0.005
		}
	},
	/*wiggleBones: {
		jaw: { 
			bone: 'Dino_Head_mouth', 
			stiffness: 250, 
			damping: 5,
			maxAngle: 0.08
		}
	}*/
} );

//console.log( 'Targets actifs :', Object.keys( dinoIK.targets ) )

// Compatible directement avec IKGizmo et WiggleRigHelper !
const gizmo = new FIK.IKGizmo( { 
	scene: scene, 
	camera: camera, 
	domElement: renderer.domElement,
	transformControls: transform, 
	orbitControls: orbit, 
	size: 0.05 
});

dinoIK.attachGizmo( gizmo );



//const jawBone = dinoIK._resolveBone( 'Dino_Head_mouth' );
const jawWiggle = dinoIK.wiggle.wiggleBones.find( ( wb ) => wb.bone === jawBone );

if ( jawBone ) {
	const baseJawY = jawBone.rotation.y;
	const jawCfg = { angleY: -0.42 }; // Inverse le signe (+0.42) si elle s'ouvre au lieu de se fermer

	const updateJaw = () => {
		jawBone.rotation.y = baseJawY + jawCfg.angleY;
		if ( jawWiggle ) jawWiggle.setRestPose();
	};

	updateJaw(); // Ferme la mâchoire au démarrage
	//gui.add( jawCfg, 'angleY', -0.8, 0.4, 0.01 ).name( 'Jaw Angle (Y)' ).onChange( updateJaw );
}


///////////////////////

const locomotion = new DinoProceduralLocomotion( dinoIK, {
	colliders: colliders,
} );


const rigHelper = new FIK.WiggleHelper( {
	solver: dinoIK,
	dotSize: 0.04,    // Ajuste selon l'échelle de ton dinosaure (ex: 0.03 à 0.15)
	lineWidth: 0.008,  // Épaisseur des segments d'os
	extraBoneMultiplier:0
} );
scene.add( rigHelper );

//console.log( 'Gizmo targets:', gizmo.targets.map( t => t.name ), 'Solvers:', Object.keys( dinoIK.solvers ) );
///////////////////////

//dinoIK._resolveBone( 'Dino_Head' ).traverse( b => { if ( b.isBone ) console.log( b.name, b.parent.name ); } );


/*
const gizmoGroup = dinoIK.targets.neck?.parent;
if ( gizmoGroup ) {
console.log( 'Enfants de IKGizmoGroup :', gizmoGroup.children.length );
gizmoGroup.children.forEach( ( child, i ) => {
	console.log( i, child.name, child.position );
} );
}

const validTargets = new Set( Object.values( dinoIK.targets ) );
gizmoGroup.children
.filter( ( c ) => !validTargets.has( c ) && !Object.values( dinoIK.poles || {} ).includes( c ) )
.forEach( ( orphan ) => gizmoGroup.remove( orphan ) );
*/

const gui = new UIL.Gui({ w:240, topClose: 'right' })
gui.add( 'title',  { name:'DINO IK', weight:'bold', align:'center' })

gui.add( gizmo, 'visible', {rename:'debug'} ).onChange( (v)=>{ rigHelper.visible=v })

gui.add( dinoIK, 'weight', { min:0, max:1.0, step:0.01 } )

gui.add( locomotion.params, 'enabled', { } )
gui.add( locomotion.params, 'moveForward', { } )

gui.add( locomotion.params, 'moveSpeed', { min:0, max:3.0, step:0.05 } )
gui.add( locomotion.params, 'turnSpeed', { min:0, max:10, step:0.05 } )

gui.add( locomotion.params, 'stepTriggerDist', { min:0, max:1.0, step:0.01, color:'#ff0' } )
gui.add( locomotion.params, 'stepDuration', { min:0, max:1.0, step:0.01, color:'#ff0' } )
gui.add( locomotion.params, 'stepHeight', { min:0, max:0.5, step:0.01, color:'#ff0' } )

gui.add( locomotion.params, 'pelvisBob', { min:0, max:0.5, step:0.01, color:'#0ff' } )
gui.add( locomotion.params, 'pelvisSway', { min:0, max:0.5, step:0.01, color:'#0ff' } )
gui.add( locomotion.params, 'pelvisRoll', { min:0, max:0.5, step:0.01, color:'#0ff' } )
gui.add( locomotion.params, 'pelvisBackOffset', { min:0, max:0.5, step:0.01, color:'#0ff' } )

gui.add( locomotion.params, 'breathSpeed', { min:0, max:5, step:0.01, color:'#0f8' } )
gui.add( locomotion.params, 'breathAmp', { min:0, max:0.5, step:0.01, color:'#0f8' } )
gui.add( locomotion.params, 'headLookAmp', { min:0, max:1.0, step:0.01, color:'#0f8' } )

//• stiffness : 60 à 250 (doux -> vif)
//• damping : 6 à 18 (ondulant -> amorti)
const tailParams = dinoIK.wiggle.items.tail.params;
const gr = gui.add('group', { name:'TAIL', color:'#D4B87B', h:30  }).onChange( ()=> dinoIK.wiggle.setParams( 'tail', tailParams ) )
gr.add( tailParams, 'stiffness', { min:20, max:400, step:1, precision:0, color:'#D4B87B' } )
gr.add( tailParams, 'stiffnessEnd', { min:10, max:300, step:1, precision:0, color:'#D4B87B' } )
gr.add( tailParams, 'damping', { min:2, max:50, step:1, precision:0, color:'#D4B87B' } )
gr.add( tailParams, 'maxAngle', { min:0.01, max:0.5, step:0.01, color:'#D4B87B' } )






// 6. Boucle d'animation avec Pause (Espace ou bouton)
const timer = new THREE.Timer();
timer.connect( document );
let animTime = 0;

function animate( stamp ) {
	
	requestAnimationFrame( animate );

	timer.update(stamp);

	const dt = timer.getDelta();

	locomotion.update( dt );
	dinoIK.update( dt );
	locomotion.applyFootSlopeAlignment();
	gizmo.update();

	
	renderer.render( scene, camera );

}

window.addEventListener( 'resize', () => {

	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize( window.innerWidth, window.innerHeight );

});

animate();
