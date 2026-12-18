
import * as UIL from 'uil';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';

import * as FIK from '../../../src/FIK.module.js';
import { Ui } from '../../Ui.js'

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
	if ( e.key === 'w' ) transform.setMode( 'translate' );
	if ( e.key === 'e' ) transform.setMode( 'rotate' );
} );

// Lumières
scene.add( new THREE.HemisphereLight( 0xffffff, 0x334455, 0.9 ) );
const dirLight = new THREE.DirectionalLight( 0xffffff, 1.4 );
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

scene.add( new THREE.GridHelper( 8, 16, 0x445566, 0x222830 ) );


class BipedSkeleton extends THREE.Group {

	constructor( scene ) {

		super();
		this.scene = scene;
		this.bones = {};
		this.boneList = [];
		this.boneLinks = [];

		this._build();

		// Rendu instancié des os via BoneHelper
		this.helper = new FIK.BoneHelper( {
			dotSize: 0.085,
			lineWidth: 0.04,
			taper: true
		} );
		this.helper.setBones( this.boneLinks );
		if ( this.scene ) this.scene.add( this.helper );

		this.update();

	}

	addBone( name, parent, offset, color = 0x58a6ff ) {

		const bone = new THREE.Bone();
		bone.name = name;
		bone.position.copy( offset );
		parent.add( bone );

		// Sauvegarde de la pose de repos
		bone.userData.restPos = bone.position.clone();
		bone.userData.restQuat = bone.quaternion.clone();

		this.bones[ name ] = bone;
		this.boneList.push( bone );

		if ( parent.isBone && offset.lengthSq() > 1e-4 ) {
			this.boneLinks.push( {
				parentBone: parent,
				childBone: bone,
				bone: { start: new THREE.Vector3(), end: new THREE.Vector3() },
				color: color
			} );
		}

		return bone;

	}

	_build() {

		const hips = this.addBone( 'hips', this, new THREE.Vector3( 0, 1.0, 0 ) );
		const spine = this.addBone( 'spine', hips, new THREE.Vector3( 0, 0.15, 0 ) );
		const spine2 = this.addBone( 'spine2', spine, new THREE.Vector3( 0, 0.22, 0 ) );
		const neck = this.addBone( 'neck', spine2, new THREE.Vector3( 0, 0.18, 0 ) );
		const head = this.addBone( 'head', neck, new THREE.Vector3( 0, 0.12, 0 ), 0x79c0ff );

		// Boîte pour la tête + visière avant pour visualiser le regard (Z+)
		const headMesh = new THREE.Mesh(
			new THREE.BoxGeometry( 0.19, 0.23, 0.21 ),
			new THREE.MeshStandardMaterial( { color: 0x58a6ff, roughness: 0.45 } )
		);
		headMesh.position.set( 0, 0.09, 0.01 );
		headMesh.castShadow = true;
		headMesh.receiveShadow = true;
		head.add( headMesh );

		const visor = new THREE.Mesh(
			new THREE.BoxGeometry( 0.15, 0.045, 0.03 ),
			new THREE.MeshStandardMaterial( { color: 0xff3366, emissive: 0x551122, roughness: 0.3 } )
		);
		visor.position.set( 0, 0.02, 0.105 );
		headMesh.add( visor );

		// Bras gauche & droit
		const lArm = this.addBone( 'leftArm', spine2, new THREE.Vector3( 0.22, 0.14, 0 ) );
		const lForeArm = this.addBone( 'leftForeArm', lArm, new THREE.Vector3( 0.28, -0.05, 0 ) );
		this.addBone( 'LeftHand', lForeArm, new THREE.Vector3( 0.26, -0.15, 0 ) );

		const rArm = this.addBone( 'rightArm', spine2, new THREE.Vector3( -0.22, 0.14, 0 ) );
		const rForeArm = this.addBone( 'rightForeArm', rArm, new THREE.Vector3( -0.28, -0.05, 0 ) );
		this.addBone( 'RightHand', rForeArm, new THREE.Vector3( -0.26, -0.15, 0 ) );

		// Jambes gauche & droite
		const lUpLeg = this.addBone( 'leftUpLeg', hips, new THREE.Vector3( 0.14, -0.05, 0 ) );
		const lLeg = this.addBone( 'leftLeg', lUpLeg, new THREE.Vector3( 0, -0.44, 0.02 ) );
		this.addBone( 'leftFoot', lLeg, new THREE.Vector3( 0, -0.43, -0.02 ) );

		const rUpLeg = this.addBone( 'rightUpLeg', hips, new THREE.Vector3( -0.14, -0.05, 0 ) );
		const rLeg = this.addBone( 'rightLeg', rUpLeg, new THREE.Vector3( 0, -0.44, 0.02 ) );
		this.addBone( 'rightFoot', rLeg, new THREE.Vector3( 0, -0.43, -0.02 ) );

	}

	resetPose( includePosition = false ) {

		for ( let i = 0; i < this.boneList.length; i ++ ) {
			const b = this.boneList[ i ];
			b.quaternion.copy( b.userData.restQuat );
			if ( includePosition ) b.position.copy( b.userData.restPos );
		}

	}

	update() {

		this.updateMatrixWorld( true );
		for ( let i = 0; i < this.boneLinks.length; i ++ ) {
			const item = this.boneLinks[ i ];
			item.bone.start.setFromMatrixPosition( item.parentBone.matrixWorld );
			item.bone.end.setFromMatrixPosition( item.childBone.matrixWorld );
		}

	}

	dispose() {

		if ( this.helper ) {
			this.helper.dispose();
			if ( this.helper.parent ) this.helper.parent.remove( this.helper );
		}

	}

}


const skeleton = new BipedSkeleton( scene );
scene.add( skeleton );
const { hips, spine, spine2, neck, head, leftUpLeg, leftLeg, rightUpLeg, rightLeg } = skeleton.bones;


// 4. Initialisation des Solvers IK
const biped = new FIK.BipedIK( {
	model: skeleton,
	scene: scene,
	damping: 0.15,
	lockFeetRotation: true,
});



const footIK = new FIK.FootPlacement( {
	biped: biped,
	colliders: colliders,
	footOffset: 0.08
} );

// Sphère cible du regard (LookAt)
const lookTarget = new THREE.Mesh(
	new THREE.SphereGeometry( 0.02, 16, 16 ),
	new THREE.MeshBasicMaterial( { color: 0xff3366 } )
);
lookTarget.position.set( 0.4, 1.65, 1.2 );
scene.add( lookTarget );

const lookAt = new FIK.LookAtIK( {
	bones: [ spine2, neck, head ],
	target: lookTarget,
	maxYaw: 75,
	maxPitch: 45
});

// Gizmos interactifs à la souris
const gizmo = new FIK.IKGizmo( {
	scene: scene,
	camera: camera,
	domElement: renderer.domElement,
	transformControls: transform,
	orbitControls: orbit,
	target: biped
} );
gizmo.handles.push( lookTarget );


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
gui.add( option, 'walking', {} )
gui.add( option, 'debug', {} ).onChange( (v)=> { gizmo.setVisible( v ) } )
gui.add( option, 'pause', { rename:'PAUSE', onName:'PLAY', mode:1 } )


const ui = new Ui( null, 'test', 'ADV' );


// 6. Boucle d'animation avec Pause (Espace ou bouton)
const timer = new THREE.Timer();
timer.connect( document );
let animTime = 0;

function animate( stamp ) {
	
	requestAnimationFrame( animate );

	timer.update(stamp);

	const dt = timer.getDelta();//clock.getDelta();
	if ( !option.pause ) {
		animTime += dt;
	}
	const t = animTime;

	// 1. Réinitialise la pose de base des os avant l'IK
	skeleton.resetPose();

	if ( option.walking ) {

		const speed = 2.4;
		const phase = t * speed;
		const swing = Math.sin( phase );
		const bounce = Math.abs( Math.cos( phase ) );

		const leftPush = Math.max( 0, swing );
		const rightPush = Math.max( 0, -swing );

		// Bassin (Hips)
		hips.position.set( swing * 0.28, 0.84 + bounce * 0.06, 0.06 );
		hips.rotation.set( 0.20, swing * 0.24, -swing * 0.14 );

		// Colonne & Épaules
		spine.rotation.set( 0.22, -swing * 0.16, swing * 0.06 );
		spine2.rotation.set( 0.10, -swing * 0.26, swing * 0.10 );

		// Jambes
		leftUpLeg.rotation.set( -0.68 + leftPush * 0.85, -leftPush * 0.15, leftPush * 0.50 );
		leftLeg.rotation.x = 0.85 - leftPush * 0.35;

		rightUpLeg.rotation.set( -0.68 + rightPush * 0.85, rightPush * 0.15, -rightPush * 0.50 );
		rightLeg.rotation.x = 0.85 - rightPush * 0.35;

		// Bras
		const lHandTarget = biped.solvers.leftArm?.target;
		const rHandTarget = biped.solvers.rightArm?.target;

		if ( lHandTarget && gizmo.selectedHandle !== lHandTarget ) {
			( lHandTarget.position || lHandTarget ).set(
				0.16 + swing * 0.28,
				1.04 - Math.abs( swing ) * 0.10,
				0.05 - swing * 0.62
			);
		}

		if ( rHandTarget && gizmo.selectedHandle !== rHandTarget ) {
			( rHandTarget.position || rHandTarget ).set(
				-0.16 + swing * 0.28,
				1.04 - Math.abs( swing ) * 0.10,
				0.05 + swing * 0.62
			);
		}
	} else {
		hips.position.set( 0, 1.0, 0 );
		hips.rotation.set( 0, 0, 0 );
	}

	// Cible du regard (figée pendant la pause sauf si sélectionnée à la souris)
	if ( !option.pause && gizmo.selectedHandle !== lookTarget ) {
		lookTarget.position.x = Math.sin( t * 1.1 ) * 0.9;
		lookTarget.position.y = 1.48 + Math.cos( t * 1.7 ) * 0.2;
	}

	// Pipeline IK toujours actif (permet d'ajuster les cibles et poles en pause)
	if ( footIK.enabled && gizmo.selectedHandle !== biped.targets.leftFoot && gizmo.selectedHandle !== biped.targets.rightFoot ) {
		footIK.update();
	}

	biped.update();
	lookAt.update();
	gizmo.update();

	// Met à jour les positions de BoneHelper depuis les os finaux
	skeleton.update()

	renderer.render( scene, camera );
}

window.addEventListener( 'resize', () => {

	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize( window.innerWidth, window.innerHeight );

});

animate();