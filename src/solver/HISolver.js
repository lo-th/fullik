import { Vector3, Vector2 } from 'three';

import { LOCAL_ABSOLUTE } from '../constants.js';
import { math } from '../math/Math.js';
import { Structure2D } from '../core/Structure2D.js';
import { Chain2D } from '../core/Chain2D.js';
import { Bone2D } from '../core/Bone2D.js';
import { Tools } from '../core/Tools.js';

export class HISolver {

	constructor( o ) {

		this.isHISolver = true;
		this.startBones = null;
		this.endBones = null;

		this.scene = o.scene || null;
		this.debug = Boolean( o.debug && this.scene );

		this.target = o.target || null;
		this.goal = null;
		this.swivelAngle = o.swivelAngle || 0;

		this.iteration = o.iteration || 15;
		this.thresholds = { position: 0.1, rotation: 0.1 };

		this.solver = new Structure2D( this.scene );

		this.bones = [];
		this.numBones = 0;
		this.rotation = [];

		this._localTarget = new Vector2();
		this._tmpVec = new Vector3();
		this._plane = o.plane || 'XY'; // 'XY' (rotation Z) ou 'ZY' (rotation X)

		this.initStructure( o );

	}

	initStructure( o ) {

		this.startBones = o.start;
		this.endBones = o.end;
		this.angles = o.angles || [];

		if ( !this.startBones || !this.endBones ) {
			Tools.error( 'HISolver: start and end bones are required.' );
			return;
		}

		// Remonte de end vers start via .parent pour gérer les squelettes avec embranchements
		const chainBones = [];
		let current = this.endBones;

		while ( current ) {
			chainBones.push( current );
			if ( current === this.startBones ) break;
			current = current.parent;
		}

		if ( chainBones[ chainBones.length - 1 ] !== this.startBones ) {
			Tools.error( 'HISolver: end bone is not a descendant of start bone.' );
			return;
		}

		this.bones = chainBones.reverse();
		this.createChain();

	}

	createChain() {

		this.numBones = this.bones.length;
		if ( this.numBones < 2 ) return;

		// Force la mise à jour des matrices monde avant de mesurer les os
		this.startBones.updateWorldMatrix( true, true );

		const chain = new Chain2D();
		chain.setFixedBaseMode( true );
		chain.setBaseboneConstraintType( LOCAL_ABSOLUTE );
		chain.setMaxIterationAttempts( this.iteration );

		this.fakeBone = new Bone2D( new Vector2( 0, -1 ), new Vector2( 0, 0 ) );

		const p0 = new Vector3();
		const p1 = new Vector3();
		const dir = new Vector3();
		const uv = new Vector2();

		for ( let i = 1; i < this.numBones; i++ ) {

			this.bones[ i - 1 ].getWorldPosition( p0 );
			this.bones[ i ].getWorldPosition( p1 );

			const lng = p0.distanceTo( p1 );
			dir.subVectors( p1, p0 ).normalize();

			if ( this._plane === 'ZY' || ( dir.x === 0 && dir.z !== 0 ) ) {
				this._plane = 'ZY';
				uv.set( dir.z, dir.y );
			} else {
				this._plane = 'XY';
				uv.set( dir.x, dir.y );
			}

			if ( uv.lengthSq() === 0 ) uv.set( 0, 1 );

			const limits = this.angles[ i - 1 ] || [ 180, 180 ];

			if ( i === 1 ) {
				chain.addBone( new Bone2D( new Vector2( 0, 0 ), null, uv, lng, limits[ 0 ], limits[ 1 ] ) );
			} else {
				chain.addConsecutiveBone( uv, lng, limits[ 0 ], limits[ 1 ] );
			}

		}

		// Initialise la cible sur la position monde de l'effecteur si aucune cible n'est fournie
		if ( !this.target ) {
			this.target = new Vector3();
			this.endBones.getWorldPosition( this.target );
		}

		this._syncLocalTarget();
		this.solver.add( chain, this._localTarget, this.debug );

	}
	_syncLocalTarget() {

		// Supporte aussi bien un THREE.Vector3 qu'un THREE.Object3D (Mesh, Bone, Group...)
		if ( this.target.isObject3D ) {
			this.target.getWorldPosition( this._tmpVec );
		} else {
			this._tmpVec.copy( this.target );
		}

		// Convertit la position cible dans l'espace relatif au parent de startBones
		if ( this.startBones.parent ) {
			this.startBones.parent.worldToLocal( this._tmpVec );
		}
		this._tmpVec.sub( this.startBones.position );

		if ( this._plane === 'ZY' ) {
			this._localTarget.set( this._tmpVec.z, this._tmpVec.y );
		} else {
			this._localTarget.set( this._tmpVec.x, this._tmpVec.y );
		}

	}

	update() {

		if ( this.numBones < 2 ) return;

		this._syncLocalTarget();
		this.solver.update();

		const bones2d = this.solver.chains[ 0 ].bones;
		const n = this.numBones - 1;
		let a, deg;

		for ( let i = 0; i < n; i++ ) {

			a = i === 0
				? math.findAngle( this.fakeBone, bones2d[ i ] )
				: math.findAngle( bones2d[ i - 1 ], bones2d[ i ] );

			deg = a * math.toDeg;
			deg += a < 0 ? 180 : -180;
			deg *= -1;

			this.rotation[ i ] = deg;

			if ( this._plane === 'ZY' ) {
				this.bones[ i ].rotation.x = deg * math.toRad;
			} else {
				this.bones[ i ].rotation.z = deg * math.toRad;
			}

		}

	}

	dispose() {

		this.solver.clear();
		this.bones = [];
		this.rotation = [];

	}

}
