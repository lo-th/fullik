import {
	PlaneGeometry,
	CylinderGeometry,
	SphereGeometry,
	Object3D,
	InstancedMesh,
	Vector3,
	Color,
	MeshBasicMaterial,
	MeshStandardMaterial
} from 'three';
import { getSharedDotMaterial } from './DotMaterial.js';

const _quad$1 = new PlaneGeometry();
const _dummy$1 = new Object3D();
const _color$1 = new Color();
const _zUnit = new Vector3( 0, 0, 1 );
const _boneDir = new Vector3();

export class BoneHelper extends Object3D {

	constructor( {
		dotSize = 1.4,
		lineWidth = 0.6,
		is2D = false,
		depthTest = true,
		taper = false
	} = {} ) {

		super();
		this.frustumCulled = false;

		this.dotSize = dotSize;
		this.lineWidth = lineWidth;
		this.is2D = is2D;
		this.items = []; // Liste des { bone, color }

		// Géométrie d'os unitaire (cylindre droit ou effilé comme les os FIK)
		const boneGeo = taper ? new CylinderGeometry( 1.0, 0.5, 1, 12 ) : new CylinderGeometry( 1, 1, 1, 8 );
		boneGeo.rotateX( Math.PI * 0.5 );

		const boneMat = is2D
			? new MeshBasicMaterial( { color: 0xffffff } )
			: new MeshStandardMaterial( { color: 0xffffff, roughness: 0.6, metalness: 0.1 } );

		if ( !depthTest ) {
			boneMat.depthTest = false;
			boneMat.transparent = true;
		}

		this._boneGeo = boneGeo;
		this._boneMat = boneMat;
		this._dots = null;
		this._lines = null;
		this._capacity = 0;

	}

	setBones( items ) {

		this.items = items;
		const count = items.length;

		if ( count === 0 ) {
			if ( this._dots ) this._dots.visible = false;
			if ( this._lines ) this._lines.visible = false;
			return;
		}

		if ( count > this._capacity ) {
			this._rebuildInstances( count );
		}

		this._dots.count = count * 2;
		this._lines.count = count;
		this._dots.visible = true;
		this._lines.visible = true;

		for ( let i = 0; i < count; i ++ ) {
			_color$1.setHex( items[ i ].color ?? 0xffffff );
			this._lines.setColorAt( i, _color$1 );
			this._dots.setColorAt( i * 2, _color$1 );
			this._dots.setColorAt( i * 2 + 1, _color$1 );
		}

		if ( this._lines.instanceColor ) this._lines.instanceColor.needsUpdate = true;
		if ( this._dots.instanceColor ) this._dots.instanceColor.needsUpdate = true;

	}

	_rebuildInstances( capacity ) {

		if ( this._dots ) {
			this._dots.dispose();
			this.remove( this._dots );
		}
		if ( this._lines ) {
			this._lines.dispose();
			this.remove( this._lines );
		}
		if ( !this.is2D ) {
			if ( this._jointGeo ) this._jointGeo.dispose();
			if ( this._jointMat ) this._jointMat.dispose();
		}

		this._capacity = capacity;

		if ( this.is2D ) {
			this._jointGeo = _quad$1;
			this._jointMat = getSharedDotMaterial();
		} else {
			this._jointGeo = new SphereGeometry( 0.5, 12, 8 );
			this._jointMat = new MeshStandardMaterial( {
				color: 0xffffff,
				roughness: 0.45,
				metalness: 0.15
			} );
		}

		this._dots = new InstancedMesh( this._jointGeo, this._jointMat, capacity * 2 );
		this._dots.frustumCulled = false;
		this._dots.castShadow = !this.is2D;
		this._dots.receiveShadow = !this.is2D;
		if ( this.is2D ) this._dots.renderOrder = 999;

		this._lines = new InstancedMesh( this._boneGeo, this._boneMat, capacity );
		this._lines.frustumCulled = false;
		this._lines.castShadow = !this.is2D;
		this._lines.receiveShadow = !this.is2D;

		this._dots.onBeforeRender = ( renderer, scene, camera ) => {

			const count = this.items.length;
			const s1 = this.dotSize;
			const s2 = s1 * 0.85;
			const is2D = this.is2D;

			if ( is2D ) _dummy$1.rotation.copy( camera.rotation );
			else _dummy$1.rotation.set( 0, 0, 0 );

			for ( let i = 0; i < count; i ++ ) {
				const b = this.items[ i ].bone;

				_dummy$1.position.set( b.start.x, b.start.y, b.start.z || 0 );
				_dummy$1.scale.setScalar( s1 );
				_dummy$1.updateMatrix();
				this._dots.setMatrixAt( i * 2, _dummy$1.matrix );

				_dummy$1.position.set( b.end.x, b.end.y, b.end.z || 0 );
				_dummy$1.scale.setScalar( s2 );
				_dummy$1.updateMatrix();
				this._dots.setMatrixAt( i * 2 + 1, _dummy$1.matrix );
			}
			this._dots.instanceMatrix.needsUpdate = true;

		};

		this._lines.onBeforeRender = () => {

			const count = this.items.length;
			const w = this.lineWidth;

			for ( let i = 0; i < count; i ++ ) {
				const b = this.items[ i ].bone;
				const sx = b.start.x, sy = b.start.y, sz = b.start.z || 0;
				const ex = b.end.x, ey = b.end.y, ez = b.end.z || 0;

				const dx = sx - ex;
				const dy = sy - ey;
				const dz = sz - ez;
				const len = Math.sqrt( dx * dx + dy * dy + dz * dz );

				if ( len > 1e-6 ) {
					const invLen = 1 / len;
					_boneDir.set( dx * invLen, dy * invLen, dz * invLen );
					_dummy$1.quaternion.setFromUnitVectors( _zUnit, _boneDir );
				}

				_dummy$1.position.set( ( sx + ex ) * 0.5, ( sy + ey ) * 0.5, ( sz + ez ) * 0.5 );
				_dummy$1.scale.set( w, w, len );
				_dummy$1.updateMatrix();
				this._lines.setMatrixAt( i, _dummy$1.matrix );
			}
			this._lines.instanceMatrix.needsUpdate = true;

		};

		this.add( this._dots, this._lines );

	}

	dispose() {

		if ( this._dots ) {
			this._dots.dispose();
			this.remove( this._dots );
			this._dots = null;
		}
		if ( this._lines ) {
			this._lines.dispose();
			this.remove( this._lines );
			this._lines = null;
		}
		if ( !this.is2D ) {
			if ( this._jointGeo ) this._jointGeo.dispose();
			if ( this._jointMat ) this._jointMat.dispose();
		}
		this._boneGeo.dispose();
		this._boneMat.dispose();
		this.items = [];
		this._capacity = 0;

	}

}
