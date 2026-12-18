import {
	Group, Mesh, Line, Vector3, OctahedronGeometry, SphereGeometry,
	MeshBasicMaterial, LineBasicMaterial, LineDashedMaterial,
	BufferGeometry, BufferAttribute
} from 'three';

import { GizmoSprite } from './GizmoSprite.js';
import { SwivelControl } from './SwivelControl.js';

// Encapsule le rendu et la synchronisation d'un seul membre/solver (IKSolver ou HISolver) : poignée cible,
//  ligne des os + articulations, et soit le pole classique (losange orange), soit un SwivelControl.

export class LimbGizmo {

	constructor( solver, label = 'limb', size = 0.08 ) {

		this.solver = solver;
		this.label = label;
		this.size = size;

		this.group = new Group();
		this.group.name = `${label}_gizmo`;
		this.handles = [];

		this._tmpVec = new Vector3();
		this._tmpEnd = new Vector3();

		// Géométries et matériaux partagés pour ce membre
		this._lineMat = new LineBasicMaterial( {
			color: 0x00ccff,
			depthTest: false,
			transparent: true,
			opacity: 0.85
		} );

		this._poleLineMat = new LineDashedMaterial( {
			color: 0xffaa00,
			dashSize: size,
			gapSize: size * 0.5,
			depthTest: false,
			transparent: true,
			opacity: 0.6
		} );

		this._jointGeo = new SphereGeometry( size * 0.4, 8, 8 );
		this._poleGeo = null;
		this._poleMat = null;

		this.targetHandle = null;
		this.poleHandle = null;
		this.swivelControl = null;
		this.poleLine = null;
		this.boneLine = null;
		this.joints = [];

		this._build();

	}

	_build() {

		const solver = this.solver;
		const label = this.label;

		// 1. Poignée Target (sans remplacer solver.target pour rester synchro avec BipedIK / CreatureIK)
		this.targetHandle = GizmoSprite.create( 0xFF6010, this.size * 1.4, 'circle' );
		this.targetHandle.name = `${label}_target`;

		if ( !solver.target ) {
			solver.target = new Group();
			solver.endBones.getWorldPosition( solver.target.position );
		}

		if ( solver.target.isObject3D ) {
			solver.target.getWorldPosition( this.targetHandle.position );
		} else {
			this.targetHandle.position.copy( solver.target );
		}

		this.group.add( this.targetHandle );
		this.handles.push( this.targetHandle );

		// 2. Contrôle du plan : SwivelControl (anneau rotatif) OU Pole classique (losange)
		if ( solver.isIKSolver && solver.goal ) {

			if ( solver.useSwivel ) {
				this.swivelControl = new SwivelControl( solver, label, this.size );
				this.group.add( this.swivelControl.handle );
				this.group.add( this.swivelControl.limitGroup );
				this.handles.push( this.swivelControl.handle );
			} else {
				this._poleGeo = new OctahedronGeometry( this.size * 0.7, 0 );
				this._poleMat = new MeshBasicMaterial( {
					color: 0xffaa00,
					wireframe: true,
					depthTest: false,
					transparent: true,
					opacity: 0.9
				} );

				this.poleHandle = new Mesh( this._poleGeo, this._poleMat );
				this.poleHandle.name = `${label}_pole`;
				this.poleHandle.renderOrder = 999;

				if ( solver.goal.isObject3D ) {
					solver.goal.getWorldPosition( this.poleHandle.position );
				} else {
					this.poleHandle.position.copy( solver.goal );
				}

				this.group.add( this.poleHandle );
				this.handles.push( this.poleHandle );
			}

			const poleGeo = new BufferGeometry().setFromPoints( [ new Vector3(), new Vector3() ] );
			this.poleLine = new Line( poleGeo, this._poleLineMat );
			this.poleLine.renderOrder = 998;
			this.group.add( this.poleLine );

		}

		// 3. Ligne de squelette et sphères d'articulations
		const numPoints = solver.bones.length;
		const positions = new Float32Array( numPoints * 3 );
		const boneGeo = new BufferGeometry();
		boneGeo.setAttribute( 'position', new BufferAttribute( positions, 3 ) );

		this.boneLine = new Line( boneGeo, this._lineMat );
		this.boneLine.frustumCulled = false;
		this.boneLine.renderOrder = 998;
		this.group.add( this.boneLine );

		for ( let i = 0; i < numPoints; i ++ ) {
			const jMesh = new Mesh( this._jointGeo, this._lineMat );
			jMesh.renderOrder = 998;
			this.group.add( jMesh );
			this.joints.push( jMesh );
		}

	}

	onHandleChange( selectedHandle ) {

		const solver = this.solver;

		if ( selectedHandle === this.targetHandle ) {
			if ( solver.target.isObject3D ) solver.target.position.copy( this.targetHandle.position );
			else solver.target.copy( this.targetHandle.position );
			return true;
		}

		if ( selectedHandle === this.poleHandle ) {
			if ( solver.goal.isObject3D ) solver.goal.position.copy( this.poleHandle.position );
			else solver.goal.copy( this.poleHandle.position );
			if ( solver.syncPoleOffset ) solver.syncPoleOffset();
			return true;
		}

		if ( this.swivelControl && selectedHandle === this.swivelControl.handle ) {
			this.swivelControl.syncFromHandle();
			return true;
		}

		return false;

	}

	update( selectedHandle ) {

		const solver = this.solver;

		// 1. Synchronisation cible
		if ( selectedHandle === this.targetHandle ) {
			if ( solver.target.isObject3D ) solver.target.position.copy( this.targetHandle.position );
			else solver.target.copy( this.targetHandle.position );
		} else if ( solver.target ) {
			if ( solver.target.isObject3D ) solver.target.getWorldPosition( this.targetHandle.position );
			else this.targetHandle.position.copy( solver.target );
		}

		// 2. Ligne des os et articulations
		const attr = this.boneLine.geometry.attributes.position;
		for ( let j = 0; j < solver.bones.length; j ++ ) {
			solver.bones[ j ].getWorldPosition( this._tmpVec );
			attr.setXYZ( j, this._tmpVec.x, this._tmpVec.y, this._tmpVec.z );
			this.joints[ j ].position.copy( this._tmpVec );
		}
		attr.needsUpdate = true;

		// 3. Pole ou Swivel
		if ( this.poleHandle && this.poleLine ) {
			if ( selectedHandle === this.poleHandle ) {
				if ( solver.goal.isObject3D ) solver.goal.position.copy( this.poleHandle.position );
				else solver.goal.copy( this.poleHandle.position );
			} else if ( solver.goal ) {
				if ( solver.goal.isObject3D ) solver.goal.getWorldPosition( this.poleHandle.position );
				else this.poleHandle.position.copy( solver.goal );
			}

			const midIndex = Math.floor( solver.bones.length * 0.5 );
			solver.bones[ midIndex ].getWorldPosition( this._tmpVec );

			const pAttr = this.poleLine.geometry.attributes.position;
			pAttr.setXYZ( 0, this._tmpVec.x, this._tmpVec.y, this._tmpVec.z );
			pAttr.setXYZ( 1, this.poleHandle.position.x, this.poleHandle.position.y, this.poleHandle.position.z );
			pAttr.needsUpdate = true;
			this.poleLine.computeLineDistances();
		} else if ( this.swivelControl && this.poleLine ) {
			solver.startBones.getWorldPosition( this._tmpVec );
			solver.endBones.getWorldPosition( this._tmpEnd );

			const pAttr = this.poleLine.geometry.attributes.position;
			pAttr.setXYZ( 0, this._tmpVec.x, this._tmpVec.y, this._tmpVec.z );
			pAttr.setXYZ( 1, this._tmpEnd.x, this._tmpEnd.y, this._tmpEnd.z );
			pAttr.needsUpdate = true;
			this.poleLine.computeLineDistances();

			this.swivelControl.update( selectedHandle === this.swivelControl.handle );
		}

	}

	dispose() {

		this.boneLine.geometry.dispose();
		if ( this.poleLine ) this.poleLine.geometry.dispose();
		if ( this._poleGeo ) this._poleGeo.dispose();
		if ( this._poleMat ) this._poleMat.dispose();
		if ( this.swivelControl ) this.swivelControl.dispose();

		this._jointGeo.dispose();
		this._lineMat.dispose();
		this._poleLineMat.dispose();

	}

}
