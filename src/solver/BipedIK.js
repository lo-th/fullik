import { Group } from 'three';

import { IKSolver } from './IKSolver.js';
import { Tools } from '../core/Tools.js';
import { math } from '../math/Math.js';

export class BipedIK {

	constructor( o ) {

		this.root = o.model || o.skeleton || o.root;
		this.scene = o.scene || null;
		this.debug = Boolean( o.debug && this.scene );

		// Mode de contrôle du plan des membres : 'pole' (losange flottant) | 'swivel' (rotation directe sur l'axe racine->fin)
		this.poleMode = o.poleMode || 'swivel';
		this.armPoleMode = o.armPoleMode || this.poleMode;
		this.legPoleMode = o.legPoleMode || this.poleMode;

		this.armSwivelLimits = o.armSwivelLimits || [ -45, 45 ];
		this.legSwivelLimits = o.legSwivelLimits || [ -30, 30 ];

		if ( !this.root ) {
			Tools.error( 'BipedIK: model or root Object3D is required.' );
			return;
		}

		const bones = o.bones || this._autoDetectBones( this.root );

		this.solvers = {};
		this.targets = o.targets || {};
		this.poles = o.poles || {};

		// 1. Colonne vertébrale (uniquement si une cible spine est demandée)
		if ( bones.spineStart && bones.spineEnd && ( this.targets.spine || o.enableSpine ) ) {
			this.solvers.spine = this._createLimb( 'spine', bones.spineStart, bones.spineEnd, {
				angles: o.spineAngles || [],
				weight: o.spineWeight ?? 0.5,
				damping: o.damping ?? 0.2,
				poleMode: 'none'
			} );
		}

		// 2. Bras gauche et droit
		if ( bones.leftArm && bones.leftHand ) {
			this.solvers.leftArm = this._createLimb( 'leftArm', bones.leftArm, bones.leftHand, {
				angles: o.armAngles || [],
				lockEndRotation: o.lockHandsRotation ?? false,
				weight: o.armWeight ?? 1.0,
				damping: o.damping ?? 0.1,
				poleMode: this.armPoleMode
			} );
		}

		if ( bones.rightArm && bones.rightHand ) {
			this.solvers.rightArm = this._createLimb( 'rightArm', bones.rightArm, bones.rightHand, {
				angles: o.armAngles || [],
				lockEndRotation: o.lockHandsRotation ?? false,
				weight: o.armWeight ?? 1.0,
				damping: o.damping ?? 0.1,
				poleMode: this.armPoleMode
			} );
		}

		// 3. Jambe gauche et droite
		if ( bones.leftUpLeg && bones.leftFoot ) {
			this.solvers.leftLeg = this._createLimb( 'leftLeg', bones.leftUpLeg, bones.leftFoot, {
				angles: o.legAngles || [],
				lockEndRotation: o.lockFeetRotation ?? true,
				weight: o.legWeight ?? 1.0,
				damping: o.damping ?? 0.1,
				poleMode: this.legPoleMode
			} );
		}

		if ( bones.rightUpLeg && bones.rightFoot ) {
			this.solvers.rightLeg = this._createLimb( 'rightLeg', bones.rightUpLeg, bones.rightFoot, {
				angles: o.legAngles || [],
				lockEndRotation: o.lockFeetRotation ?? true,
				weight: o.legWeight ?? 1.0,
				damping: o.damping ?? 0.1,
				poleMode: this.legPoleMode
			} );
		}

	}

	_createLimb( name, start, end, config ) {

		let target = this.targets[ name ] || null;

		if ( !target ) {
			target = new Group();
			target.name = `${name}_target`;
			end.updateWorldMatrix( true, false );
			end.getWorldPosition( target.position );
		}

		const mode = config.poleMode ?? this.poleMode;
		const useSwivel = mode === 'swivel';
		let pole = this.poles[ name ] || null;

		if ( mode !== 'none' && !pole && name !== 'spine' ) {
			pole = new Group();
			pole.name = `${name}_pole`;

			const midBone = end.parent && end.parent !== start ? end.parent : start;
			midBone.updateWorldMatrix( true, false );
			midBone.getWorldPosition( pole.position );

			if ( name.includes( 'Arm' ) ) {
				pole.position.z -= 0.45;
			} else if ( name.includes( 'Leg' ) ) {
				pole.position.z += 0.5;
			}
		}

		const solver = new IKSolver( {
			start,
			end,
			target,
			goal: pole,
			followBone: useSwivel ? 'parent' : ( config.followBone ?? 'bone' ),
			angles: config.angles,
			lockEndRotation: config.lockEndRotation,
			weight: config.weight,
			damping: config.damping,
			scene: this.scene,
			debug: this.debug
		});

		solver.useSwivel = useSwivel;
		solver.swivelLimits = config.swivelLimits || ( name.includes( 'Leg' ) ? this.legSwivelLimits : this.armSwivelLimits );

		this.targets[ name ] = solver.target;
		if ( solver.goal ) this.poles[ name ] = solver.goal;

		return solver;

	}

	_autoDetectBones( root ) {

		const found = {};
		const match = ( name, patterns ) => patterns.some( ( p ) => p.test( name ) );

		root.traverse( ( obj ) => {
			if ( !obj.isBone ) return;
			const n = obj.name;

			// Colonne vertébrale (Mixamo + Daz abdomen/chest)
			if ( !found.spineStart && match( n, [ /^abdomen$/i, /spine$/i, /spine1/i, /spine_01/i ] ) ) found.spineStart = obj;
			if ( match( n, [ /^neck$/i, /neck/i, /^head$/i ] ) && !found.spineEnd ) found.spineEnd = obj;

			// Bras gauche (lArm, LeftArm, Arm_L...)
			if ( match( n, [ /^lArm$/i, /left.*arm$/i, /arm.*l$/i, /upperarm.*l/i, /l_upperarm/i ] ) && !/fore/i.test( n ) ) found.leftArm = obj;
			if ( match( n, [ /^lHand$/i, /left.*hand$/i, /hand.*l$/i, /l_hand/i ] ) ) found.leftHand = obj;

			// Bras droit (rArm, RightArm, Arm_R...)
			if ( match( n, [ /^rArm$/i, /right.*arm$/i, /arm.*r$/i, /upperarm.*r/i, /r_upperarm/i ] ) && !/fore/i.test( n ) ) found.rightArm = obj;
			if ( match( n, [ /^rHand$/i, /right.*hand$/i, /hand.*r$/i, /r_hand/i ] ) ) found.rightHand = obj;

			// Jambe gauche (lThigh -> lFoot)
			if ( match( n, [ /^lThigh$/i, /left.*upleg/i, /thigh.*l$/i, /upperleg.*l/i, /l_thigh/i ] ) ) found.leftUpLeg = obj;
			if ( match( n, [ /^lFoot$/i, /left.*foot$/i, /foot.*l$/i, /l_foot/i ] ) ) found.leftFoot = obj;

			// Jambe droite (rThigh -> rFoot)
			if ( match( n, [ /^rThigh$/i, /right.*upleg/i, /thigh.*r$/i, /upperleg.*r/i, /r_thigh/i ] ) ) found.rightUpLeg = obj;
			if ( match( n, [ /^rFoot$/i, /right.*foot$/i, /foot.*r$/i, /r_foot/i ] ) ) found.rightFoot = obj;
		} );

		return found;

	}

	// Règle le poids global (0..1) de tous les membres d'un coup
	setWeight( weight ) {

		for ( const key in this.solvers ) {
			this.solvers[ key ].weight = math.clamp( weight, 0, 1 );
		}

	}

	// Règle le lissage global (0..0.99) de tous les membres
	setDamping( damping ) {

		for ( const key in this.solvers ) {
			this.solvers[ key ].damping = math.clamp( damping, 0, 0.99 );
		}

	}

	update() {

		if ( this.solvers.spine ) this.solvers.spine.update();
		if ( this.solvers.leftArm ) this.solvers.leftArm.update();
		if ( this.solvers.rightArm ) this.solvers.rightArm.update();
		if ( this.solvers.leftLeg ) this.solvers.leftLeg.update();
		if ( this.solvers.rightLeg ) this.solvers.rightLeg.update();

	}

	dispose() {

		for ( const key in this.solvers ) {
			this.solvers[ key ].dispose();
		}
		this.solvers = {};

	}

}
