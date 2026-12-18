import { Raycaster, Vector2, Vector3, Matrix3, Quaternion, Group, LineSegments, EdgesGeometry, PlaneGeometry, LineBasicMaterial, BufferGeometry, Float32BufferAttribute } from 'three';

import { math } from '../math/Math.js';

export class FootPlacement {

	constructor( o ) {

		const rig = o.creature || o.biped || null;
		this.biped = rig;

		this.leftLeg = o.leftLeg || ( rig && rig.solvers && ( rig.solvers.leftLeg || rig.solvers.leftFoot ) ) || null;
		this.rightLeg = o.rightLeg || ( rig && rig.solvers && ( rig.solvers.rightLeg || rig.solvers.rightFoot ) ) || null;
		this.hips = o.hips || this._findHips( rig && ( rig.model || rig.root ) );

		this._leftToe = this._findToeBone( this.leftLeg && this.leftLeg.endBones );
		this._rightToe = this._findToeBone( this.rightLeg && this.rightLeg.endBones );

		this.footOffset = o.footOffset !== undefined ? o.footOffset : 0.08;
		this.toeForwardOffset = o.toeForwardOffset !== undefined ? o.toeForwardOffset : 0.12;
		this.forwardAxis = o.forwardAxis ? o.forwardAxis.clone().normalize() : new Vector3( 0, 0, 1 );
		this.debug = o.debug ?? true;
		this.scene = o.scene || ( rig && rig.scene ) || null;

		this._leftNormal = new Vector3( 0, 1, 0 );
		this._rightNormal = new Vector3( 0, 1, 0 );
		this._fwdWorld = new Vector3();
		this._soleQuat = new Quaternion();

		if ( this.debug && this.scene ) {
			this._leftDebug = this._createDebugVisual( 0x00ffff );
			this._rightDebug = this._createDebugVisual( 0xff2244 );
		}

		this.colliders = o.colliders || [];
		this.enabled = o.enabled !== undefined ? o.enabled : true;

		//this.footOffset = o.footOffset !== undefined ? o.footOffset : 0.08;
		this.rayHeight = o.rayHeight || 0.6;
		this.rayDistance = o.rayDistance || 1.5;
		this.maxStepHeight = o.maxStepHeight || 0.5;
		this.alignToNormal = o.alignToNormal !== undefined ? o.alignToNormal : true;

		this.footSmooth = o.footSmooth || 0.25;
		this.hipsSmooth = o.hipsSmooth || 0.2;

		// Temporaires pré-alloués
		this._raycaster = new Raycaster()
		this._raycaster.firstHitOnly = true;
		this._downDir = new Vector3( 0, -1, 0 );
		this._upDir = new Vector3( 0, 1, 0 );
		this._hits = [];
		

		this._leftPos = new Vector3();
		this._rightPos = new Vector3();
		this._leftQuat = new Quaternion();
		this._rightQuat = new Quaternion();

		this._rayOrigin = new Vector3();
		this._hitNormal = new Vector3();
		this._normalMatrix = new Matrix3();
		this._alignQuat = new Quaternion();
		this._animFootPos = new Vector3();
		this._animFootQuat = new Quaternion();

		this._hipsOffset = 0;
		this._appliedHipsOffset = 0;
		this._initialized = false;

		// Réutilise directement les targets existants des solvers (compatible IKGizmo)
		if ( this.leftLeg ) {
			if ( !this.leftLeg.target || !this.leftLeg.target.isObject3D ) {
				this.leftLeg.target = new Group();
			}
			this.leftLeg.lockEndRotation = this.alignToNormal;
		}
		if ( this.rightLeg ) {
			if ( !this.rightLeg.target || !this.rightLeg.target.isObject3D ) {
				this.rightLeg.target = new Group();
			}
			this.rightLeg.lockEndRotation = this.alignToNormal;
		}

	}

	_findToeBone( footBone ) {

		if ( !footBone ) return null;
		return footBone.children.find( ( c ) => c.isBone ) || null;

	}

	_findHips( root ) {

		if ( !root ) return null;
		let hips = null;
		root.traverse( ( obj ) => {
			if ( !hips && obj.isBone && /hips|pelvis/i.test( obj.name ) ) {
				hips = obj;
			}
		} );
		return hips;

	}

	_solveFoot( legSolver, smoothPos, smoothQuat, smoothNormal, debugObj ) {

		if ( !legSolver || !legSolver.endBones ) return 0;

		const footBone = legSolver.endBones;
		footBone.updateWorldMatrix( true, false );
		footBone.getWorldPosition( this._animFootPos );
		footBone.getWorldQuaternion( this._animFootQuat );

		if ( !this._initialized ) {
			smoothPos.copy( this._animFootPos );
			smoothQuat.copy( this._animFootQuat );
			smoothNormal.set( 0, 1, 0 );
		}

		// Direction avant horizontale du pied : vecteur cheville -> orteil (infaillible sur tous les rigs !)
		const toeBone = legSolver === this.leftLeg ? this._leftToe : this._rightToe;

		if ( toeBone ) {
			toeBone.updateWorldMatrix( true, false );
			toeBone.getWorldPosition( this._fwdWorld ).sub( this._animFootPos );
		} else {
			const refObj = this.hips || ( this.biped && this.biped.root );
			if ( refObj ) {
				refObj.getWorldQuaternion( this._soleQuat );
				this._fwdWorld.copy( this.forwardAxis ).applyQuaternion( this._soleQuat );
			} else {
				this._fwdWorld.copy( this.forwardAxis ).applyQuaternion( this._animFootQuat );
			}
		}

		this._fwdWorld.y = 0;
		if ( this._fwdWorld.lengthSq() > 1e-6 ) this._fwdWorld.normalize();
		else this._fwdWorld.set( 0, 0, 1 );

		// Raycast décalé de toeForwardOffset vers l'avant du pied
		const probeX = this._animFootPos.x + this._fwdWorld.x * this.toeForwardOffset;
		const probeZ = this._animFootPos.z + this._fwdWorld.z * this.toeForwardOffset;

		this._rayOrigin.set( probeX, this._animFootPos.y + this.rayHeight, probeZ );
		this._raycaster.set( this._rayOrigin, this._downDir );
		this._raycaster.far = this.rayHeight + this.rayDistance;

		this._hits.length = 0;
		this._raycaster.intersectObjects( this.colliders, true, this._hits );
		let targetY = this._initialized ? smoothPos.y : this._animFootPos.y;
		let deltaY = 0;
		this._hitNormal.set( 0, 1, 0 );

		if ( this._hits.length > 0 ) {

			const hit = this._hits[ 0 ];
			const groundY = hit.point.y + this.footOffset;
			const diff = groundY - this._animFootPos.y;

			if ( Math.abs( diff ) <= this.maxStepHeight ) {
				targetY = groundY;
				deltaY = diff;

				if ( this.alignToNormal && hit.face ) {
					this._normalMatrix.getNormalMatrix( hit.object.matrixWorld );
					this._hitNormal.copy( hit.face.normal ).applyMatrix3( this._normalMatrix ).normalize();
				}
			}

		}

		smoothNormal.lerp( this._hitNormal, this.footSmooth ).normalize();
		this._alignQuat.setFromUnitVectors( this._upDir, smoothNormal );
		this._animFootQuat.premultiply( this._alignQuat );

		this._animFootPos.y = targetY;
		smoothPos.lerp( this._animFootPos, this.footSmooth );
		smoothQuat.slerp( this._animFootQuat, this.footSmooth );

		// Mise à jour du carré et de la croix sous l'avant-pied
		if ( debugObj ) {
			debugObj.visible = this.enabled && this.debug;
			debugObj.position.copy( smoothPos ).addScaledVector( this._fwdWorld, this.toeForwardOffset );
			debugObj.position.y -= this.footOffset;

			const yaw = Math.atan2( this._fwdWorld.x, this._fwdWorld.z );
			this._soleQuat.setFromAxisAngle( this._upDir, yaw );
			debugObj.quaternion.copy( this._alignQuat ).multiply( this._soleQuat );
		}

		return deltaY;

	}

	update() {

		if ( !this.enabled || this.colliders.length === 0 ) return;

		// 1. Annule proprement l'offset appliqué à la frame précédente (évite toute accumulation)
		/*if ( this.hips && this._appliedHipsOffset !== 0 ) {
			this.hips.position.y -= this._appliedHipsOffset;
			this._appliedHipsOffset = 0;
			this.hips.updateMatrixWorld( true );
		}*/

		if ( this.hips ) {
			if ( this._appliedHipsOffset !== 0 ) {
				this.hips.position.y -= this._appliedHipsOffset;
				this._appliedHipsOffset = 0;
			}
			this.hips.updateWorldMatrix( true, true );
		}

		// 2. Calcule la hauteur de sol sous chaque pied
		const leftDeltaY = this._solveFoot( this.leftLeg, this._leftPos, this._leftQuat, this._leftNormal, this._leftDebug );
		const rightDeltaY = this._solveFoot( this.rightLeg, this._rightPos, this._rightQuat, this._rightNormal, this._rightDebug );

		this._initialized = true;

		// 3. Abaisse le bassin selon le pied le plus bas sans jamais cumuler d'une frame à l'autre
		const lowestOffset = Math.min( 0, leftDeltaY, rightDeltaY );
		this._hipsOffset = math.lerp( this._hipsOffset, lowestOffset, this.hipsSmooth );

		/*if ( this.hips && Math.abs( this._hipsOffset ) > 1e-5 ) {
			this.hips.position.y += this._hipsOffset;
			this._appliedHipsOffset = this._hipsOffset;
			this.hips.updateMatrixWorld( true );
		}*/

		if ( this.hips && Math.abs( this._hipsOffset ) > 1e-5 ) {
			const parentScaleY = this.hips.parent ? this.hips.parent.matrixWorld.elements[ 5 ] : 1;
			const localOffset = parentScaleY > 1e-6 ? this._hipsOffset / parentScaleY : this._hipsOffset;
			this.hips.position.y += localOffset;
			this._appliedHipsOffset = localOffset;
			this.hips.updateMatrixWorld( true );
		}

		

		// 4. Met à jour directement les cibles des solvers (et leurs gizmos associés)
		if ( this.leftLeg && this.leftLeg.target ) {
			this.leftLeg.target.position.copy( this._leftPos );
			this.leftLeg.target.quaternion.copy( this._leftQuat );
			this.leftLeg.target.updateMatrixWorld( true );
		}

		if ( this.rightLeg && this.rightLeg.target ) {
			this.rightLeg.target.position.copy( this._rightPos );
			this.rightLeg.target.quaternion.copy( this._rightQuat );
			this.rightLeg.target.updateMatrixWorld( true );
		}

	}

	_createDebugVisual( color = 0xff2244, size = 0.24 ) {

		const group = new Group();

		const plane = new PlaneGeometry( size, size );
		plane.rotateX( -Math.PI * 0.5 );
		const square = new LineSegments(
			new EdgesGeometry( plane ),
			new LineBasicMaterial( { color, depthTest: false, transparent: true, opacity: 0.9 } )
		);
		plane.dispose();

		const c = size * 0.22;
		const crossGeo = new BufferGeometry();
		crossGeo.setAttribute( 'position', new Float32BufferAttribute( [
			-c, 0, -c,  c, 0,  c,
			-c, 0,  c,  c, 0, -c
		], 3 ) );
		const cross = new LineSegments(
			crossGeo,
			new LineBasicMaterial( { color: 0xffaa00, depthTest: false } )
		);

		square.renderOrder = 999;
		cross.renderOrder = 999;
		group.add( square, cross );
		this.scene.add( group );
		return group;

	}

	dispose() {

		this.reset();

		const cleanHelper = ( group ) => {
			if ( !group ) return;
			group.traverse( ( child ) => {
				if ( child.geometry ) child.geometry.dispose();
				if ( child.material ) child.material.dispose();
			} );
			if ( group.parent ) group.parent.remove( group );
		};

		cleanHelper( this._leftDebug );
		cleanHelper( this._rightDebug );
		this._leftDebug = null;
		this._rightDebug = null;

		this.colliders = [];
		this.leftLeg = null;
		this.rightLeg = null;
		this.hips = null;

	}

	reset() {

		if ( this.hips && this._appliedHipsOffset !== 0 ) {
			this.hips.position.y -= this._appliedHipsOffset;
			this.hips.updateMatrixWorld( true );
		}
		this._hipsOffset = 0;
		this._appliedHipsOffset = 0;
		this._initialized = false;

	}

}
