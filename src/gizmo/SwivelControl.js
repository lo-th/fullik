import {
	Group, Mesh, Line, LineSegments, Vector3, Quaternion,
	TorusGeometry, CircleGeometry, BufferGeometry,
	MeshBasicMaterial, LineBasicMaterial, DoubleSide
} from 'three';

const _zUnit = new Vector3( 0, 0, 1 );

// Encapsule l'anneau rotatif orange, l'arc translucide des limites [min, max], l'aiguille et le calcul borné de rotation autour de l'axe startBones -> endBones.

export class SwivelControl {

	constructor( solver, label = 'limb', size = 0.08 ) {

		this.solver = solver;
		this.size = size;

		this.totalAngle = 0;
		this.lastAngle = 0;
		this.dragStartQuat = new Quaternion();

		this._tmpStart = new Vector3();
		this._tmpEnd = new Vector3();
		this._tmpAxis = new Vector3();
		this._tmpAlignQuat = new Quaternion();
		this._tmpTwistQuat = new Quaternion();

		// 1. Anneau rotatif manipulable (Torus)
		this._ringGeo = new TorusGeometry( size * 0.4, size * 0.1, 10, 28 );
		this._ringMat = new MeshBasicMaterial( {
			color: 0xffaa00,
			depthTest: false,
			transparent: true,
			opacity: 0.9
		} );

		this.handle = new Mesh( this._ringGeo, this._ringMat );
		this.handle.name = `${label}_swivel`;
		this.handle.renderOrder = 999;
		this.handle.userData.isSwivelHandle = true;
		this.handle.userData.swivelControl = this;

		// 2. Visuel des limites angulaires (éventail + butées + aiguille)
		const limits = solver.swivelLimits || [ -90, 90 ];
		const minRad = limits[ 0 ] * ( Math.PI / 180 );
		const maxRad = limits[ 1 ] * ( Math.PI / 180 );
		this.limitGroup = this._buildLimitVisual( minRad, maxRad );

	}

	_buildLimitVisual( minRad, maxRad ) {

		const group = new Group();
		const radius = this.size * 1.45;
		const span = Math.max( 0.01, maxRad - minRad );
		const offset = Math.PI * 0.5;

		const sectorGeo = new CircleGeometry( radius, 32, minRad + offset, span );
		const sectorMat = new MeshBasicMaterial( {
			color: 0xffaa00,
			transparent: true,
			opacity: 0.18,
			side: DoubleSide,
			depthTest: false
		} );
		const sector = new Mesh( sectorGeo, sectorMat );
		sector.renderOrder = 997;
		group.add( sector );

		const pts = [
			new Vector3( 0, 0, 0 ),
			new Vector3( Math.cos( minRad + offset ) * radius, Math.sin( minRad + offset ) * radius, 0 ),
			new Vector3( 0, 0, 0 ),
			new Vector3( Math.cos( maxRad + offset ) * radius, Math.sin( maxRad + offset ) * radius, 0 )
		];
		const ticksGeo = new BufferGeometry().setFromPoints( pts );
		const ticksMat = new LineBasicMaterial( {
			color: 0xffaa00,
			transparent: true,
			opacity: 0.85,
			depthTest: false
		} );
		const ticks = new LineSegments( ticksGeo, ticksMat );
		ticks.renderOrder = 998;
		group.add( ticks );

		const needleGeo = new BufferGeometry().setFromPoints( [
			new Vector3( 0, 0, 0 ),
			new Vector3( 0, radius * 1.08, 0 )
		] );
		const needleMat = new LineBasicMaterial( {
			color: 0xffffff,
			depthTest: false
		} );
		this.needle = new Line( needleGeo, needleMat );
		this.needle.renderOrder = 999;
		group.add( this.needle );

		this._limitGeos = [ sectorGeo, ticksGeo, needleGeo ];
		this._limitMats = [ sectorMat, ticksMat, needleMat ];
		group.visible = false;

		return group;

	}

	beginDrag() {

		this.dragStartQuat.copy( this.handle.quaternion );
		this.lastAngle = 0;

	}

	syncFromHandle() {

		const solver = this.solver;
		if ( !solver.goal ) return;

		solver.startBones.getWorldPosition( this._tmpStart );
		solver.endBones.getWorldPosition( this._tmpEnd );

		this._tmpAxis.subVectors( this._tmpEnd, this._tmpStart );
		if ( this._tmpAxis.lengthSq() < 1e-8 ) return;
		this._tmpAxis.normalize();

		this._tmpAlignQuat.copy( this.dragStartQuat ).invert();
		this._tmpTwistQuat.copy( this._tmpAlignQuat ).multiply( this.handle.quaternion );

		const currentAngle = 2 * Math.atan2( this._tmpTwistQuat.z, this._tmpTwistQuat.w );
		let delta = currentAngle - this.lastAngle;
		if ( delta > Math.PI ) delta -= Math.PI * 2;
		if ( delta < -Math.PI ) delta += Math.PI * 2;
		this.lastAngle = currentAngle;

		const limits = solver.swivelLimits || [ -90, 90 ];
		const minRad = limits[ 0 ] * ( Math.PI / 180 );
		const maxRad = limits[ 1 ] * ( Math.PI / 180 );

		const prevTotal = this.totalAngle;
		const nextTotal = Math.max( minRad, Math.min( maxRad, prevTotal + delta ) );
		const appliedDelta = nextTotal - prevTotal;

		if ( Math.abs( appliedDelta ) < 1e-6 ) return;

		this.totalAngle = nextTotal;
		solver.swivelAngle = nextTotal * ( 180 / Math.PI );

		this._tmpTwistQuat.setFromAxisAngle( this._tmpAxis, appliedDelta );
		if ( solver.goal.isObject3D ) {
			solver.goal.position.sub( this._tmpStart ).applyQuaternion( this._tmpTwistQuat ).add( this._tmpStart );
			solver.goal.updateMatrixWorld( true );
		} else {
			solver.goal.sub( this._tmpStart ).applyQuaternion( this._tmpTwistQuat ).add( this._tmpStart );
		}

		if ( solver.syncPoleOffset ) solver.syncPoleOffset();

	}

	update( isSelected ) {

		this.solver.startBones.getWorldPosition( this._tmpStart );
		this.solver.endBones.getWorldPosition( this._tmpEnd );

		this.handle.position.copy( this._tmpStart );
		this._tmpAxis.subVectors( this._tmpEnd, this._tmpStart );

		if ( this._tmpAxis.lengthSq() > 1e-8 ) {
			this._tmpAxis.normalize();
			this._tmpAlignQuat.setFromUnitVectors( _zUnit, this._tmpAxis );

			if ( !isSelected ) {
				this._tmpTwistQuat.setFromAxisAngle( _zUnit, this.totalAngle );
				this.handle.quaternion.copy( this._tmpAlignQuat ).multiply( this._tmpTwistQuat );
			}

			this.limitGroup.visible = isSelected;
			this.limitGroup.position.copy( this._tmpStart );
			this.limitGroup.quaternion.copy( this._tmpAlignQuat );
			this.needle.rotation.z = this.totalAngle;
		}

	}

	dispose() {

		this._ringGeo.dispose();
		this._ringMat.dispose();
		for ( let i = 0; i < this._limitGeos.length; i ++ ) this._limitGeos[ i ].dispose();
		for ( let i = 0; i < this._limitMats.length; i ++ ) this._limitMats[ i ].dispose();

	}

}
