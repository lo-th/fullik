import {
	PlaneGeometry,
	CylinderGeometry,
	Object3D,
	InstancedMesh,
	Vector3,
	Color,
	MeshBasicMaterial,
	MeshStandardMaterial
} from 'three';
import { getSharedDotMaterial } from './DotMaterial.js';

const _quad = new PlaneGeometry();
const _cyl = new CylinderGeometry( 1, 1, 1 );
_cyl.rotateX( Math.PI / 2 );

const _dummy = new Object3D();
const _v1 = new Vector3();
const _v2 = new Vector3();
const _color = new Color();


export class WiggleHelper extends Object3D {

	constructor( {
		skeleton = null,
		solver = null, // Accepte CreatureIK, BipedIK ou IKSolver
		dotSize = 0.25,
		lineWidth = 0.02,
		colorStatic = '#006CFF',
		colorIK = '#00E676',
		colorWiggle = '#FC7229',
		colorTarget = '#FF007F',
		extraBoneMultiplier = 1
	} = {} ) {

		super();

		this.frustumCulled = false;

		const targetSkeleton = skeleton || ( solver ? solver.skeleton : null );
		if ( !targetSkeleton ) {
			console.warn( 'WiggleRigHelper: missing skeleton or solver.' );
			return;
		}

		this.skeleton = targetSkeleton;
		this.solver = solver;
		this.colors = { colorStatic, colorIK, colorWiggle, colorTarget };

		const { wiggleSet, ikSet } = this._collectBoneRoles();

		this.links = [];
		this.linkTypes = [];


		targetSkeleton.bones.forEach( ( bone ) => {
			bone.children.forEach( ( child ) => {
				if ( !child.isBone ) return;
				this.links.push( [ bone, child ] );
				if ( wiggleSet.has( child ) || wiggleSet.has( bone ) ) this.linkTypes.push( 'wiggle' );
				else if ( ikSet.has( child ) && ikSet.has( bone ) ) this.linkTypes.push( 'ik' );
				else this.linkTypes.push( 'static' );
			} );
		} );

		this.finalBones = targetSkeleton.bones.filter( ( b ) => !b.children.some( ( c ) => c.isBone ) );
		this.finalBoneLengths = this.finalBones.map( ( b ) => b.position.length() || 0.1 );
		this.finalBoneExtensions = this.finalBones.map( () => new Vector3() );

		const springTargets = solver && solver.wiggle ? solver.wiggle.springTargets : [];
		const totalDots = targetSkeleton.bones.length + this.finalBones.length + springTargets.length;
		const totalLines = this.links.length + this.finalBones.length + springTargets.length;

		this.dots = new InstancedMesh( _quad, getSharedDotMaterial(), totalDots );
		this.dots.renderOrder = 999;
		this.dots.frustumCulled = false;

		this.lines = new InstancedMesh(
			_cyl,
			new MeshBasicMaterial( { color: 0xffffff, transparent: true, depthTest: false } ),
			totalLines
		);
		this.lines.renderOrder = 998;
		this.lines.frustumCulled = false;

		this._applyColors( wiggleSet, ikSet, springTargets.length );
		this._bindUpdates( dotSize, lineWidth, extraBoneMultiplier, springTargets );

		this.add( this.dots, this.lines );

	}

	_collectBoneRoles() {

		const wiggleSet = new Set();
		const ikSet = new Set();
		const solver = this.solver;

		if ( !solver ) return { wiggleSet, ikSet };

		// 1. Collecte des os Wiggle individuels et des WiggleChains
		const wiggleManager = solver.wiggle;
		if ( wiggleManager ) {

			if ( wiggleManager.wiggleBones ) {
				for ( const wb of wiggleManager.wiggleBones ) {
					wiggleSet.add( wb.bone );
				}
			}

			if ( wiggleManager.wiggleChains ) {
				for ( const chain of wiggleManager.wiggleChains ) {
					for ( const bone of chain.bones ) {
						wiggleSet.add( bone );
					}
				}
			}

		}

		// 2. Collecte des os résolus par IK (CreatureIK / BipedIK -> solver.solvers, ou IKSolver seul -> solver.bones)
		if ( solver.solvers ) {
			for ( const key in solver.solvers ) {
				const subSolver = solver.solvers[ key ];
				if ( subSolver && subSolver.bones ) {
					for ( const bone of subSolver.bones ) {
						if ( bone.isBone ) ikSet.add( bone );
					}
				}
			}
		} else if ( solver.bones ) {
			for ( const bone of solver.bones ) {
				if ( bone.isBone ) ikSet.add( bone );
			}
		}

		return { wiggleSet, ikSet };

	}

	_applyColors( wiggleSet, ikSet, springCount ) {

		const colors = this.colors;

		const pickBoneColor = ( bone ) => {
			if ( wiggleSet.has( bone ) ) return colors.colorWiggle;
			if ( ikSet.has( bone ) ) return colors.colorIK;
			return colors.colorStatic;
		};

		// Points d'articulation
		this.skeleton.bones.forEach( ( b, i ) => this.dots.setColorAt( i, _color.setStyle( pickBoneColor( b ) ) ) );
		this.finalBones.forEach( ( b, i ) => this.dots.setColorAt( this.skeleton.bones.length + i, _color.setStyle( pickBoneColor( b ) ) ) );

		_color.setStyle( colors.colorTarget );
		for ( let i = 0; i < springCount; i ++ ) {
			this.dots.setColorAt( this.skeleton.bones.length + this.finalBones.length + i, _color );
		}

		// Segments d'os
		this.links.forEach( ( [ boneA, boneB ], i ) => {
			const isWiggle = wiggleSet.has( boneA ) || wiggleSet.has( boneB );
			const isIK = ikSet.has( boneA ) && ikSet.has( boneB );
			const hex = isWiggle ? colors.colorWiggle : isIK ? colors.colorIK : colors.colorStatic;
			this.lines.setColorAt( i, _color.setStyle( hex ) );
		} );

		this.finalBones.forEach( ( b, i ) => this.lines.setColorAt( this.links.length + i, _color.setStyle( pickBoneColor( b ) ) ) );

		_color.setStyle( colors.colorTarget );
		for ( let i = 0; i < springCount; i ++ ) {
			this.lines.setColorAt( this.links.length + this.finalBones.length + i, _color );
		}

		if ( this.dots.instanceColor ) this.dots.instanceColor.needsUpdate = true;
		if ( this.lines.instanceColor ) this.lines.instanceColor.needsUpdate = true;

	}

	refreshColors() {

		const { wiggleSet, ikSet } = this._collectBoneRoles();
		const springTargets = this.solver && this.solver.wiggle ? this.solver.wiggle.springTargets : [];
		this._applyColors( wiggleSet, ikSet, springTargets.length );

	}

	_bindUpdates( dotSize, lineWidth, extraMult, springTargets ) {

		this.dots.onBeforeRender = ( renderer, scene, camera ) => {

			let idx = 0;

			for ( const bone of this.skeleton.bones ) {
				bone.getWorldPosition( _dummy.position );
				_dummy.scale.setScalar( dotSize );
				_dummy.rotation.copy( camera.rotation );
				_dummy.updateMatrix();
				this.dots.setMatrixAt( idx ++, _dummy.matrix );
			}

			for ( let i = 0; i < this.finalBones.length; i ++ ) {
				_v1.set( 0, this.finalBoneLengths[ i ] * extraMult, 0 );
				this.finalBones[ i ].localToWorld( _v1 );
				this.finalBoneExtensions[ i ].copy( _v1 );

				_dummy.position.copy( _v1 );
				_dummy.scale.setScalar( dotSize * 0.8 );
				_dummy.rotation.copy( camera.rotation );
				_dummy.updateMatrix();
				this.dots.setMatrixAt( idx ++, _dummy.matrix );
			}

			for ( const st of springTargets ) {
				_dummy.position.copy( st.position );
				_dummy.scale.setScalar( dotSize * 1.2 );
				_dummy.rotation.copy( camera.rotation );
				_dummy.updateMatrix();
				this.dots.setMatrixAt( idx ++, _dummy.matrix );
			}

			this.dots.instanceMatrix.needsUpdate = true;
			this.dots.computeBoundingSphere();

		};

		this.lines.onBeforeRender = () => {

			let idx = 0;

			for ( const [ boneA, boneB ] of this.links ) {
				boneA.getWorldPosition( _v1 );
				boneB.getWorldPosition( _v2 );
				this._setSegment( idx ++, _v1, _v2, lineWidth );
			}

			for ( let i = 0; i < this.finalBones.length; i ++ ) {
				this.finalBones[ i ].getWorldPosition( _v1 );
				this._setSegment( idx ++, _v1, this.finalBoneExtensions[ i ], lineWidth );
			}

			for ( const st of springTargets ) {
				st._readSource( _v1 );
				this._setSegment( idx ++, _v1, st.position, lineWidth * 0.6 );
			}

			this.lines.instanceMatrix.needsUpdate = true;
			this.lines.computeBoundingSphere();

		};

	}

	_setSegment( index, p1, p2, width ) {

		_dummy.position.copy( p1 ).lerp( p2, 0.5 );
		_dummy.scale.set( width, width, p1.distanceTo( p2 ) );
		_dummy.lookAt( p1 );
		_dummy.updateMatrix();
		this.lines.setMatrixAt( index, _dummy.matrix );

	}

	dispose() {

		if ( this.dots ) {
			this.dots.dispose();
			this.remove( this.dots );
		}
		if ( this.lines ) {
			this.lines.material.dispose();
			this.lines.dispose();
			this.remove( this.lines );
		}

	}

}

