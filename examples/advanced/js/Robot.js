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

const ui = new Ui( null, 'robot', 'ADV' );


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

// character

const model = await Pool.load_GLTF( '../assets/models/kuka_arm.glb' );
Pool.Tools.addShadow( model );
scene.add( model );

const skeletonHelper = new CustomSkeletonHelper(model);
 scene.add( skeletonHelper );
 skeletonHelper.visible = false

 const bones = {}

 model.traverse((child) => {
    if (child.isBone){
         child.initialQuaternion = child.quaternion.clone();
         child.initialPosition = child.position.clone();
    	    bones[child.name] = child;

    }
 });

 //console.log(bones)

 // RANGE OF MOTION

 // ARM 

 // A0 > base 
 // A1 > rotation axe X : 170 to -170
 // A2 > rotation axe Y : 45 to -190
 // A3 > rotation axe Y : 156 to -120
 // A4 > rotation axe X : 185 to 185
 // A5 > rotation axe Y : 120 to -120
 // A6 > rotation axe X : 350 to -350

 // PINCE

 // p1 > translation Z : 0 to 2.5
 // p2 > translation Z : 0 to 2.5


// 5. Liaison avec l'interface UI

const option = {
	weight:1,
	damping:0.15, // lissage
	foot_ik:true,
	look_at:true,
	walking:true,
	debug:true,
	pause:false,

	A1:0,
	A2:0,
	A3:0,
	A4:0,
	A5:0,
	A6:0,

	P:0,

}

const gui = new UIL.Gui({ w:240, topClose: 'right' })
gui.add( 'title',  { name:'DYNAMIC IK', weight:'bold', align:'center' })
gui.add( option, 'weight', { min:0, max:1, step:0.01 }  ).onChange( (v) => biped.setWeight( v ) )
gui.add( option, 'damping', { min:0, max:1, step:0.01 }  ).onChange( (v) => biped.setDamping( v ) )
/*gui.add( option, 'foot_ik', {} ).onChange( (v) => { footIK.enabled = v; if ( !v ) footIK.reset(); } )
gui.add( option, 'look_at', {} ).onChange( (v) => { lookAt.weight = v ? 1.0 : 0.0; } )
gui.add( option, 'walking', {} )
gui.add( option, 'debug', {} ).onChange( (v)=> { gizmo.setVisible( v ) } )
gui.add( option, 'pause', { rename:'PAUSE', onName:'PLAY', mode:1 } )

gui.add(option, 'A1', { min:-170, max:170, step:1 }  ).onChange( (v) => setAngle( bones.A1, v ) )
gui.add(option, 'A2', { min:-135, max:100, step:1 }  ).onChange( (v) => setAngle( bones.A2, v, 'Y' ) )
gui.add(option, 'A3', { min:-156, max:120, step:1 }  ).onChange( (v) => setAngle( bones.A3, v, 'Y' ) )
gui.add(option, 'A4', { min:-185, max:185, step:1 }  ).onChange( (v) => setAngle( bones.A4, v ) )
gui.add(option, 'A5', { min:-120, max:120, step:1 }  ).onChange( (v) => setAngle( bones.A5, v, 'Y' ) )
gui.add(option, 'A6', { min:-350, max:350, step:1 }  ).onChange( (v) => setAngle( bones.A6, v ) )

gui.add(option, 'P', { min:-0.025, max:0, step:0.001, precision:3 }  ).onChange( (v) => { setLocalOffset( bones.P1, v ); setLocalOffset( bones.P2, -v );} )*/

function setAngle(bone, degrees, axe = 'X') {
	const radians = THREE.MathUtils.degToRad(degrees);
	bone.quaternion.copy(bone.initialQuaternion);
	if(axe === 'X' ) bone.rotateX(radians);
	if(axe === 'Y' ) bone.rotateY(radians);
}

function setLocalOffset(bone,distance) {
    bone.position.copy(bone.initialPosition);
    bone.translateZ(distance)
}


// Cible manipulable pour la pince (position + orientation)
const endTarget = new THREE.Object3D();
bones.A6.updateWorldMatrix( true, false );
bones.A6.getWorldPosition( endTarget.position );
bones.A6.getWorldQuaternion( endTarget.quaternion );
scene.add( endTarget );

const poleTarget = new THREE.Object3D();
poleTarget.position.set( 0, 1.8, 0.5 );
scene.add( poleTarget );


// Solveur 3D contraint de A1 jusqu'à A6 (ignore automatiquement A1_plus, P1 et P2)
const robotIK = new FIK.IKSolver( {
	start: bones.A1,
	end: bones.A6,
	ignore: [ 'A1_plus' ],
	target: endTarget,
	//goal: poleTarget,
	//followBone: 'bone', // <-- Le pole tourne avec la tourelle A1 !
	iteration: 60,
	thresholds: { position: 0.0001 },
	damping: 0.08,
	lockEndRotation: false,
	angles: [
		// A1 : Tourelle sur X (-170° à +170°)
		{ type: 'turret', axis: new THREE.Vector3( 1, 0, 0 ),  min: -170, max: 170 },
		// A2 : Épaule sur Y (autorise toute la course avant/arrière)
		{ axis: new THREE.Vector3( 0, 1, 0 ), min: -190, max: 190 },
		// A3 : Coude sur Y (autorise toute la flexion avant/arrière)
		{ axis: new THREE.Vector3( 0, 1, 0 ), min: -156, max: 156 },
		// A4 : Torsion avant-bras sur X
		{ type: 'twist', axis: new THREE.Vector3( 1, 0, 0 ), min: -185, max: 185 },
		//{ rotor: 180 },
		// A5 : Poignet sur Y
		{ axis: new THREE.Vector3( 0, 1, 0 ), min: -120, max: 120 },
		// A6 : Pince sur X
		{ type: 'twist', axis: new THREE.Vector3( 1, 0, 0 ), min: -350, max: 350 }
	]
});

// Gizmo avec cercle cyan sur la pince
const gizmo = new FIK.IKGizmo( {
	scene: scene,
	camera: camera,
	domElement: renderer.domElement,
	transformControls: transform,
	orbitControls: orbit,
	size: 0.08
});

gizmo.add( robotIK );

const DEG2RAD = THREE.MathUtils.DEG2RAD;

const WAYPOINTS = [
	{ pos: new THREE.Vector3( 0.75, 0.35,  0.45 ), rot: new THREE.Euler( 0, 0, -65 * DEG2RAD ), grip: 0.0,  pause: 0.6 }, // 1. Approche pièce gauche (pince ouverte)
	{ pos: new THREE.Vector3( 0.75, 0.18,  0.45 ), rot: new THREE.Euler( 0, 0, -85 * DEG2RAD ), grip: 1.0,  pause: 0.5 }, // 2. Descente & fermeture pince
	{ pos: new THREE.Vector3( 0.65, 0.75,  0.00 ), rot: new THREE.Euler( 45 * DEG2RAD, 0, -30 * DEG2RAD ), grip: 1.0,  pause: 0.2 }, // 3. Levage & passage centre
	{ pos: new THREE.Vector3( 0.55, 0.65, -0.65 ), rot: new THREE.Euler( -90 * DEG2RAD, 0, -45 * DEG2RAD ), grip: 1.0,  pause: 0.3 }, // 4. Rotation tourelle vers droite
	{ pos: new THREE.Vector3( 0.70, 0.22, -0.55 ), rot: new THREE.Euler( -90 * DEG2RAD, 0, -85 * DEG2RAD ), grip: 0.0,  pause: 0.6 }, // 5. Dépose pièce droite & ouverture pince
	{ pos: new THREE.Vector3( 0.65, 0.80,  0.00 ), rot: new THREE.Euler( 0, 0, 0 ), grip: 0.0,  pause: 0.2 }  // 6. Retour position haute neutre
];

const ikTarget = robotIK.target;
const _wpQuat = new THREE.Quaternion();

const autoDemo = {
	enabled: true,
	speed: 0.85,
	index: 0,
	t: 0,
	waitTimer: 0,
	gripValue: 0,
	startPos: ikTarget.position.clone(),
	startQuat: ikTarget.quaternion.clone(),
};

transform.addEventListener( 'dragging-changed', ( e ) => {
	if ( e.value ) autoDemo.enabled = false;
});

function updateRobotDemo( dt ) {
	if ( !autoDemo.enabled ) return;

	const wp = WAYPOINTS[ autoDemo.index ];

	if ( autoDemo.waitTimer > 0 ) {
		autoDemo.waitTimer -= dt;
		autoDemo.gripValue = THREE.MathUtils.lerp( autoDemo.gripValue, wp.grip, dt * 8 );
		applyGripper( autoDemo.gripValue );
		return;
	}

	autoDemo.t += dt * autoDemo.speed;
	const k = Math.min( autoDemo.t, 1 );
	const smooth = k * k * ( 3 - 2 * k );

	// Interpolation fluide de la position ET de la rotation 3D de la cible
	ikTarget.position.lerpVectors( autoDemo.startPos, wp.pos, smooth );
	_wpQuat.setFromEuler( wp.rot );
	ikTarget.quaternion.slerpQuaternions( autoDemo.startQuat, _wpQuat, smooth );

	autoDemo.gripValue = THREE.MathUtils.lerp( autoDemo.gripValue, wp.grip, dt * 6 );
	applyGripper( autoDemo.gripValue );

	if ( k >= 1 ) {
		autoDemo.waitTimer = wp.pause;
		autoDemo.t = 0;
		autoDemo.startPos.copy( wp.pos );
		autoDemo.startQuat.copy( _wpQuat );
		autoDemo.index = ( autoDemo.index + 1 ) % WAYPOINTS.length;
	}
}

const restP1 = bones.P1.position.clone();
const restP2 = bones.P2.position.clone();

function applyGripper( amount ) {
	//if ( !boneP1 || !boneP2 ) return;
	const stroke = 0.025 * amount; // Course de fermeture des mors P1 / P2
	bones.P1.position.y = restP1.y - stroke;
	bones.P2.position.y = restP2.y + stroke;
}


// ['A1', 'A1_plus', 'A2', 'A3', 'A4', 'A5', 'A6', 'P2', 'P1']

// 6. Boucle d'animation avec Pause (Espace ou bouton)
const timer = new THREE.Timer();
timer.connect( document );
let animTime = 0;

function animate( stamp ) {
	
	requestAnimationFrame( animate );

	timer.update(stamp);

	const dt = timer.getDelta();//clock.getDelta();

	updateRobotDemo( dt );

	if ( robotIK ) robotIK.update();
	if ( gizmo ) gizmo.update();

	renderer.render( scene, camera );
}

window.addEventListener( 'resize', () => {

	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize( window.innerWidth, window.innerHeight );

});

animate();