import * as UIL from 'uil';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import * as FIK from '../../../src/FIK.module.js';
import { Pool } from '../../../libs/3TH/Pool.js';
import { CustomSkeletonHelper } from '../../../libs/3TH/CustomSkeletonHelper.js';
import { Ui } from '../../Ui.js';

// 1. Scène, caméra et rendu
const scene = new THREE.Scene();
scene.background = new THREE.Color( 0x161a1e );

const camera = new THREE.PerspectiveCamera( 45, window.innerWidth / window.innerHeight, 0.1, 100 );
camera.position.set( -1.5, 1.8, 2.2 );

const renderer = new THREE.WebGLRenderer( { antialias: true } );
renderer.setSize( window.innerWidth, window.innerHeight );
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.5;
document.body.appendChild( renderer.domElement );

const orbit = new OrbitControls( camera, renderer.domElement );
orbit.target.set( 0, 1.0, 0 );
orbit.update();

const transform = new TransformControls( camera, renderer.domElement );
transform.size = 0.75
//transform.showX = false
scene.add( transform.getHelper() );

const pmremGenerator = new THREE.PMREMGenerator( renderer );
scene.environment = pmremGenerator.fromScene( new RoomEnvironment(), 0.01 ).texture;
scene.environmentIntensity = 0.8

const ui = new Ui( null, 'human', 'ADV' );



// Lumières
//scene.add( new THREE.HemisphereLight( 0xffffff, 0x334455, 0.9 ) );
const dirLight = new THREE.DirectionalLight( 0xffffff, 1 );
dirLight.position.set( 3, 6, 4 );
dirLight.castShadow = true;
scene.add( dirLight );

// 2. Terrain de test (sol + marche + plan incliné pour FootPlacement)
const colliders = [];
const floorMat = new THREE.MeshStandardMaterial( { color: 0x2b323b, roughness: 0.8 } );

const ground = new THREE.Mesh( new THREE.PlaneGeometry( 8, 8 ), floorMat );
ground.rotation.x = -Math.PI*0.5;
ground.position.y = -0.01;
ground.receiveShadow = true;
scene.add( ground );
colliders.push( ground );

scene.add( new THREE.GridHelper( 8, 16, 0x445566, 0x222830 ) );

// deco

const step = new THREE.Mesh( new THREE.BoxGeometry( 0.6, 0.1, 3 ), new THREE.MeshStandardMaterial( { color: 0x3a4756 } ) );
step.position.set( 0, 0, 0 );
step.receiveShadow = true;
step.castShadow = true;
scene.add( step );
colliders.push( step );

const ramp = new THREE.Mesh( new THREE.BoxGeometry( 1.4, 0.1, 3 ), new THREE.MeshStandardMaterial( { color: 0x3a4756 } ) );
ramp.position.set( -0.5, 0.05, 0 );
ramp.rotation.z = -0.25;
ramp.receiveShadow = true;
scene.add( ramp );
colliders.push( ramp );

const ramp2 = new THREE.Mesh( new THREE.BoxGeometry( 1.4, 0.1, 3 ), new THREE.MeshStandardMaterial( { color: 0x3a4756 } ) );
ramp2.position.set( 0.5, 0.05, 0 );
ramp2.rotation.z = 0.25;
ramp2.receiveShadow = true;
scene.add( ramp2 );
colliders.push( ramp2 );


// Sphère cible du regard (LookAt)

const lookTarget = new THREE.Object3D()
lookTarget.position.set( 0, 1.65, 1 );
scene.add( lookTarget );


// character

const isPlayAnimation = false;

const model = await Pool.load_GLTF( '../assets//models/woman_low.glb' );
Pool.Tools.addShadow( model );
scene.add( model );

await Pool.loadAsync(['avatar_c.jpg', 'avatar_n.jpg'], {path: '../assets/textures/'} );

const material = new THREE.MeshStandardMaterial({
	map:Pool.get('avatar_c', 'texture'),
	normalMap:Pool.get('avatar_n', 'texture'),
	normalScale:new THREE.Vector2(0.5,-0.5),
	roughness:0.5,
    metalness:0.02,

})

const skeletonHelper = new CustomSkeletonHelper(model);
scene.add( skeletonHelper );
skeletonHelper.visible = false;

// À exécuter UNE SEULE FOIS juste après avoir chargé `model` :
const restPose = new Map();
model.traverse( ( obj ) => {
	if ( obj.isMesh ) {
		//if(obj.name === 'hair_man_low') obj.visible = false
		if(obj.name === 'body_low') obj.material = material;
		console.log(obj.name)
	}
	if ( obj.isBone ) {
		restPose.set( obj, {
			position: obj.position.clone(),
			quaternion: obj.quaternion.clone()
		} );
	}
} );


// 1. Bipède complet (détecte automatiquement lArm/lForeArm/lHand, rArm/rForeArm/rHand, lThigh/lShin/lFoot, rThigh/rShin/rFoot)
const biped = new FIK.BipedIK( {
	model: model,
	scene: scene,
	damping: 0.12,
	followBone: 'bone',
	lockFeetRotation: true,
	lockHandsRotation: false
} );

// 2. Adaptation au sol (détecte 'hip' + lFoot / rFoot)
const footIK = new FIK.FootPlacement( {
	biped: biped,
	colliders: colliders,
	footOffset: 0.1
} );

// 3. Suivi du regard calibré sur les axes du modèle (+Y avant, -Z haut)
const chest = model.getObjectByName( 'chest' );
const neck = model.getObjectByName( 'neck' );
const head = model.getObjectByName( 'head' );


const lookAt = new FIK.LookAtIK( {
	bones: [ chest, neck, head ].filter( Boolean ),
	boneWeights: [ 0.25, 0.45, 1.0 ], // Poids par os
	target: lookTarget,
	forwardAxis: new THREE.Vector3( 0, 1, 0 ),
	upAxis: new THREE.Vector3( 0, 0, -1 ),
	maxYaw: 70,
	maxPitch: 45
} );

// 4. Gizmos interactifs
const gizmo = new FIK.IKGizmo( {
	scene: scene,
	camera: camera,
	domElement: renderer.domElement,
	transformControls: transform,
	orbitControls: orbit,
	target: biped
} );

// 2. Ajoute une poignée cliquable dans IKGizmo pour manipuler lookTarget à la souris
gizmo.addTarget( lookTarget, {
	name: 'lookTarget',
	color: 0xFF0000, // Cyan pour la distinguer des mains/pieds (vert) et des poles (orange)
	shape: 'disc',
	size: 0.02
} );

// Ajoute une poignée jaune du bassin dans IKGizmo
gizmo.addTarget( model.getObjectByName( 'hip' ), {
	name: 'hip',
	color: 0xffdd00,
	shape: 'square',
	size: 0.04
} );



window.addEventListener( 'keydown', ( e ) => {
	if ( e.key === 'w' ) transform.setMode( 'translate' );
	if ( e.key === 'e' ) transform.setMode( 'rotate' );
	/*if ( e.key === 'r' || e.key === 'R' ) {
		_hipUserOffset.set( 0, 0, 0 );
		_hipUserQuatOffset.identity();
	}*/
} );


// 5. Liaison avec l'interface UI

const option = {
	weight:1,
	damping:0.15, // lissage
	foot_ik:true,
	look_at:true,
	walking:true,
	debug:true,
	pause:false,
}

const gui = new UIL.Gui({ w:240, topClose: 'right' })
gui.add( 'title',  { name:'DYNAMIC IK', weight:'bold', align:'center' })
gui.add( option, 'weight', { min:0, max:1, step:0.01 }  ).onChange( (v) => biped.setWeight( v ) )
gui.add( option, 'damping', { min:0, max:1, step:0.01 }  ).onChange( (v) => biped.setDamping( v ) )
gui.add( option, 'foot_ik', {} ).onChange( (v) => { footIK.enabled = v; if ( !v ) footIK.reset(); } )
gui.add( option, 'look_at', {} ).onChange( (v) => { lookAt.weight = v ? 1.0 : 0.0; } )
//gui.add( option, 'walking', {} )
gui.add( option, 'debug', {} ).onChange( (v)=> { gizmo.setVisible( v ) } )
gui.add( option, 'pause', { rename:'PAUSE', onName:'PLAY', mode:1 } )


// 6. Boucle d'animation avec Pause (Espace ou bouton)
const timer = new THREE.Timer();
timer.connect( document );
let animTime = 0;

function animate( stamp ) {
	
	requestAnimationFrame( animate );

	timer.update(stamp);
	const dt = timer.getDelta();

	if ( !option.pause ) {
		animTime += dt;
	}
	const t = animTime;

	// 1. Met à jour l'animation de base (réinitialise automatiquement les os à chaque frame)
	if ( model ){ 
		if(isPlayAnimation) model.mixer.update( dt );
		else {

			// 1. Restaure la pose de repos propre avant de recalculer l'IK
			restPose.forEach( ( state, bone ) => {
				bone.position.copy( state.position );
				bone.quaternion.copy( state.quaternion );
			} );

		}
	}

	// 2. FootPlacement calcule d'abord la position naturelle du bassin par rapport au sol
	if ( footIK && footIK.enabled ) footIK.update();

	if ( gizmo ) gizmo.applyCustomTargets();

	// 3. Oriente le torse, le cou et la tête vers la cible du regard
	if ( lookAt ) lookAt.update();

	// 4. Applique l'IK sur les jambes et les bras
	if ( biped ) biped.update();

	// 5. Met à jour les lignes et poignées visuelles
	if ( gizmo ) gizmo.update();

	renderer.render( scene, camera );
}

window.addEventListener( 'resize', () => {

	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize( window.innerWidth, window.innerHeight );

});

animate();