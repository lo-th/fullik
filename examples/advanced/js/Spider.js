import * as UIL from 'uil';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';

import * as FIK from '../../../src/FIK.module.js';
import { Pool } from '../../../libs/3TH/Pool.js';
import { CustomSkeletonHelper } from '../../../libs/3TH/CustomSkeletonHelper.js';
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
const dirLight = new THREE.DirectionalLight( 0xffffff, 1.4 );
dirLight.position.set( 3, 6, 4 );
dirLight.castShadow = true;
scene.add( dirLight );

const ui = new Ui( null, 'spider', 'ADV' );

// 2. Terrain de test (sol + marche + plan incliné pour FootPlacement)
const colliders = [];

const floorMat = new THREE.MeshStandardMaterial( { color: 0x2b323b, roughness: 0.8 } );

/*const ground = new THREE.Mesh( new THREE.PlaneGeometry( 8, 8 ), floorMat );
ground.rotation.x = -Math.PI*0.5;
ground.position.y = -0.01;
ground.receiveShadow = true;
scene.add( ground );
colliders.push( ground );*/

//scene.add( new THREE.GridHelper( 8, 16, 0x445566, 0x222830 ) );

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
		colliders.push( child )
	}
});


// character

const model = await Pool.load_GLTF( '../assets/models/spider.glb' );
Pool.Tools.addShadow( model );
scene.add( model );

const skeletonHelper = new CustomSkeletonHelper(model, 0.04);
scene.add( skeletonHelper );
skeletonHelper.visible = false

const bones = {}
const boneList = []

model.traverse((child) => {
	if (child.isMesh){
		const old = child.material;
		child.material = new THREE.MeshStandardMaterial({
			map:old.map,
			roughness:0.1,
			alphaTest:0.5
		})
		
	}
    if (child.isBone){
        child.initialQuaternion = child.quaternion.clone();
        child.initialPosition = child.position.clone();
   	    bones[child.name] = child;
   	    boneList.push(child.name)
    }
});

//console.log(boneList)


// 1. Initialisation du Gizmo vectoriel (connecté à la scène, caméra, renderer et OrbitControls)

const gizmo = new FIK.IKGizmo( {
	scene: scene,
	camera: camera,
	domElement: renderer.domElement,
	transformControls: transform,
	orbitControls: orbit,
	size: 0.01
});

//gizmo.setTargetStyle( { shape: 'circle', color: 0x00ff88, size: 0.08 } );
//gizmo.setPoleStyle( { shape: 'square', color: 0xff9900, size: 0.06 } );



const bodyBone = model.getObjectByName( 'S_Body' );
const abdomenBone = model.getObjectByName( 'S_abdomen' );
const restBodyPos = bodyBone.position.clone();
const restBodyRot = bodyBone.rotation.clone(); // <--- Conserve l'orientation de repos exacte du GLB !
const restAbdomenRot = abdomenBone ? abdomenBone.rotation.clone() : null;

const legNames = [
	'S_LLeg1', 'S_LLeg2', 'S_LLeg3', 'S_LLeg4',
	'S_RLeg1', 'S_RLeg2', 'S_RLeg3', 'S_RLeg4'
];


// Décalage de phase tétrapode :
// Groupe A (phase 0) : L1, R2, L3, R4
// Groupe B (phase 0.5) : R1, L2, R3, L4
const legPhases = {
	S_LLeg1: 0.0, S_RLeg2: 0.0, S_LLeg3: 0.0, S_RLeg4: 0.0,
	S_RLeg1: 0.5, S_LLeg2: 0.5, S_RLeg3: 0.5, S_LLeg4: 0.5
};

const spiderLegs = [];

legNames.forEach( ( prefix ) => {

	const root = model.getObjectByName( prefix + '1' );
	const knee = model.getObjectByName( prefix + '2' );
	const ankle = model.getObjectByName( prefix + 'Ankle' );

	// Cible au sol (pied)
	const footTarget = new THREE.Object3D();
	ankle.getWorldPosition( footTarget.position );
	scene.add( footTarget );

	// 2. Pole target (genou) placé juste au-dessus et à l'extérieur du genou
	const kneePole = new THREE.Object3D();
	const bodyWorldPos = new THREE.Vector3();
	bodyBone.getWorldPosition( bodyWorldPos );
	knee.getWorldPosition( kneePole.position );

	const outward = kneePole.position.clone().sub( bodyWorldPos ).setY( 0 ).normalize();
	kneePole.position.addScaledVector( outward, 0.08 );
	kneePole.position.y += 0.06;
	scene.add( kneePole );

	const ik = new FIK.IKSolver( {
		start: root,
		end: ankle,
		target: footTarget,
		goal: kneePole,
		followBone: 'parent', // Suit automatiquement le thorax S_Body
		iteration: 20,
		damping: 0.12,
		angles: [
			{ rotor: 140 }, // Hanche (LegX1)
			{ rotor: 150 }, // Genou (LegX2)
			{ rotor: 150 }  // Cheville (LegX3)
		]
	});

	ik.useSwivel = true;
	ik.swivelLimits = [-25,25]

	gizmo.add( ik );

	// Récupère la poignée active créée par IKGizmo
	const activeTarget = ik.target;

	spiderLegs.push( {
		name: prefix,
		ik,
		target: activeTarget,
		pole: ik.goal,
		phase: legPhases[ prefix ],
		restFootPos: activeTarget.position.clone()
	} );

});

// Met automatiquement la marche en pause si tu attrapes une cible à la souris
gizmo.transformControls.addEventListener( 'dragging-changed', ( e ) => {
	if ( e.value ) spiderWalk.enabled = false;
} );


/////////////////////////

// Stocke les positions de repos en coordonnées LOCALES du model
spiderLegs.forEach( ( leg ) => {
	leg.localRestPos = model.worldToLocal( leg.restFootPos.clone() );
	leg.localPoleOffset = model.worldToLocal( leg.pole.position.clone() );
} );

function updateSpiderAll( dt ) {

	if ( !spiderWalk.enabled ) return;

	// 1. Calcul de l'intention de mouvement (clavier ou marche auto)
	let throttle = spiderController.autoWalk ? 1 : 0;
	let steer = 0;

	if ( keys.forward ) throttle += 1;
	if ( keys.backward ) throttle -= 1;
	if ( keys.left ) steer += 1;
	if ( keys.right ) steer -= 1;

	throttle = THREE.MathUtils.clamp( throttle, -1, 1 );
	const isMoving = Math.abs( throttle ) > 0.01 || Math.abs( steer ) > 0.01;

	// 2. Rotation et déplacement du modèle dans la scène
	if ( Math.abs( steer ) > 0.01 ) {
		model.rotation.y += steer * spiderController.turnSpeed * dt;
	}

	if ( Math.abs( throttle ) > 0.01 ) {
		const forwardVec = new THREE.Vector3( 0, 0, 1 );
		if ( spiderWalk.forwardAxis === 'x' ) forwardVec.set( 1, 0, 0 );
		forwardVec.applyQuaternion( model.quaternion );
		model.position.addScaledVector( forwardVec, throttle * spiderController.moveSpeed * dt );
	}

	// 3. Avancement du cycle de marche (ralentit à l'arrêt)
	const cycleFactor = isMoving ? ( Math.abs( throttle ) || 0.6 ) : 0;
	spiderWalk.time += dt * spiderWalk.speed * cycleFactor;

	const halfStride = spiderWalk.stepLength * 0.5;
	const axis = spiderWalk.forwardAxis;
	let avgGroundY = 0;

	// 4. Placement des 8 pieds + Raycast terrain
	spiderLegs.forEach( ( leg ) => {

		const p = ( spiderWalk.time + leg.phase ) % 1.0;
		let offsetForward = 0;
		let offsetUp = 0;

		if ( isMoving ) {
			if ( p < 0.5 ) {
				const t = p / 0.5;
				offsetForward = THREE.MathUtils.lerp( halfStride, -halfStride, t );
			} else {
				const t = ( p - 0.5 ) / 0.5;
				const smooth = t * t * ( 3 - 2 * t );
				offsetForward = THREE.MathUtils.lerp( -halfStride, halfStride, smooth );
				offsetUp = Math.sin( t * Math.PI ) * spiderWalk.stepHeight;
			}
		}

		// Position locale désirée -> Monde
		const targetWorld = leg.localRestPos.clone();
		targetWorld[ axis ] += offsetForward * ( throttle >= 0 ? 1 : -1 );
		model.localToWorld( targetWorld );

		// Détection de la hauteur du sol sous le pied
		const groundY = getGroundHeight( targetWorld.x, targetWorld.z, 0 );
		avgGroundY += groundY;

		targetWorld.y = groundY + offsetUp;
		leg.target.position.copy( targetWorld );

		// Mise à jour de la position du Pole target dans l'espace monde
		const poleWorld = leg.localPoleOffset.clone();
		model.localToWorld( poleWorld );
		leg.pole.position.copy( poleWorld );

	} );

	// 5. Adaptation de la hauteur globale du corps au relief moyen
	avgGroundY /= spiderLegs.length;
	model.position.y = THREE.MathUtils.lerp( model.position.y, avgGroundY, 10 * dt );

	// 6. Respiration / balancement naturel du thorax et de l'abdomen
	const bounce = Math.sin( spiderWalk.time * Math.PI * 4 );
	const sway = Math.cos( spiderWalk.time * Math.PI * 2 );

	bodyBone.position.y = restBodyPos.y + bounce * 0.008;
	bodyBone.rotation.set(
		restBodyRot.x + bounce * 0.02,
		restBodyRot.y + sway * 0.02,
		restBodyRot.z
	);

	if ( abdomenBone && restAbdomenRot ) {
		abdomenBone.rotation.x = restAbdomenRot.x + bounce * 0.04;
		abdomenBone.rotation.y = restAbdomenRot.y - sway * 0.05;
	}

}




/////////////////////////


const spiderWalk = {
	enabled: true,
	speed: 1.5,       // Vitesse du cycle de marche (cycles/sec)
	stepLength: 0.14, // Longueur d'une enjambée (ajuste selon l'échelle de ton modèle)
	stepHeight: 0.06, // Hauteur de levée de la patte
	forwardAxis: 'z', // Direction avant de l'araignée ('z' ou 'x', inverse le signe si elle recule)
	time: 0
};

const spiderController = {
	moveSpeed: 0.45,
	turnSpeed: 2.2,
	autoWalk: false // Si false, avance uniquement quand tu appuies sur ZQSD/flèches
};

/// KEY

const keys = { forward: false, backward: false, left: false, right: false };

window.addEventListener( 'keydown', ( e ) => {
	const k = e.key.toLowerCase();
	if ( k === 'z' || k === 'w' || e.key === 'ArrowUp' ) keys.forward = true;
	if ( k === 's' || e.key === 'ArrowDown' ) keys.backward = true;
	if ( k === 'q' || k === 'a' || e.key === 'ArrowLeft' ) keys.left = true;
	if ( k === 'd' || e.key === 'ArrowRight' ) keys.right = true;
} );

window.addEventListener( 'keyup', ( e ) => {
	const k = e.key.toLowerCase();
	if ( k === 'z' || k === 'w' || e.key === 'ArrowUp' ) keys.forward = false;
	if ( k === 's' || e.key === 'ArrowDown' ) keys.backward = false;
	if ( k === 'q' || k === 'a' || e.key === 'ArrowLeft' ) keys.left = false;
	if ( k === 'd' || e.key === 'ArrowRight' ) keys.right = false;
} );


/// GUI

const gui = new UIL.Gui({ w:240, topClose: 'right' })
gui.add( 'title',  { name:'SPIDER IK', weight:'bold', align:'center' })

gui.add( spiderController, 'autoWalk' )
gui.add( spiderController, 'moveSpeed', { min:0.1, max:1.5, step:0.05 } )
gui.add( spiderWalk, 'speed', { min:0.2, max:3.0, step:0.1 } )//.name( 'Cadence des pas' );
gui.add( spiderWalk, 'stepLength', { min:0.05, max:0.35, step:0.01 }, 0.05, 0.35, 0.01 )
gui.add( spiderWalk, 'stepHeight', { min:0.01, max:0.2, step:0.01 }, 0.01, 0.20, 0.01 )
gui.add( gizmo, 'visible', {rename:'debug'} )

// 6. Boucle d'animation avec Pause (Espace ou bouton)
const timer = new THREE.Timer();
timer.connect( document );
let animTime = 0;

function animate( stamp ) {
	
	requestAnimationFrame( animate );

	timer.update(stamp);

	const dt = timer.getDelta();

	//updateSpiderWalk( dt );
	updateSpiderAll( dt );

	spiderLegs.forEach( ( leg ) => leg.ik.update() );
	gizmo.update();

	renderer.render( scene, camera );

}

window.addEventListener( 'resize', () => {

	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize( window.innerWidth, window.innerHeight );

});

animate();