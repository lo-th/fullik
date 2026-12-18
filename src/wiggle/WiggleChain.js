import { WiggleBone } from './WiggleBone.js';

export class WiggleChain {

	constructor( rootBone, options = {} ) {

		this.rootBone = rootBone;
		this.enabled = options.enabled ?? true;
		this.bones = [];
		this.wiggleBones = [];

		this.options = {
			enabled: options.enabled ?? true,
			additive: options.additive ?? false,
			stiffness: options.stiffness ?? 800,
			stiffnessEnd: options.stiffnessEnd ?? ( options.stiffness ?? 800 ) * 0.35,
			damping: options.damping ?? 25,
			dampingEnd: options.dampingEnd ?? ( options.damping ?? 25 ) * 0.5,
			maxAngle: options.maxAngle ?? Math.PI * 0.45,
			maxAngleEnd: options.maxAngleEnd ?? ( options.maxAngle ?? Math.PI * 0.45 ),
			gravity: options.gravity ?? 0,
			mass: options.mass ?? 1
		};

		// 1. Collecte de la chaîne d'os (liste explicite ou parcours automatique des premiers enfants)
		if ( Array.isArray( options.bones ) && options.bones.length > 0 ) {
			this.bones = options.bones.filter( ( b ) => b && b.isBone );
		} else if ( rootBone ) {
			let current = rootBone;
			const maxDepth = options.maxDepth ?? 32;
			while ( current && current.isBone && this.bones.length < maxDepth ) {
				this.bones.push( current );
				current = current.children.find( ( c ) => c.isBone ) || null;
			}
		}

		// 2. Paramètres progressifs de la base (t = 0) vers la pointe (t = 1)
		const stiffnessStart = options.stiffness ?? 800;
		const stiffnessEnd = options.stiffnessEnd ?? stiffnessStart * 0.35;

		const dampingStart = options.damping ?? 25;
		const dampingEnd = options.dampingEnd ?? dampingStart * 0.5;

		const maxAngleStart = options.maxAngle ?? Math.PI * 0.45;
		const maxAngleEnd = options.maxAngleEnd ?? maxAngleStart;

		const count = this.bones.length;

		for ( let i = 0; i < count; i ++ ) {

			const t = count > 1 ? i / ( count - 1 ) : 0;
			const stiffness = stiffnessStart + ( stiffnessEnd - stiffnessStart ) * t;
			const damping = dampingStart + ( dampingEnd - dampingStart ) * t;
			const maxAngle = maxAngleStart + ( maxAngleEnd - maxAngleStart ) * t;

			const wb = new WiggleBone( this.bones[ i ], {
				stiffness,
				damping,
				mass: options.mass ?? 1,
				gravity: options.gravity ?? 0,
				additive: options.additive ?? false,
				maxAngle
			} );

			this.wiggleBones.push( wb );

		}

	}

	update( dt = 0.016 ) {

		if ( !this.enabled ) return;

		// Mise à jour séquentielle parent -> enfant indispensable pour propager l'onde
		for ( let i = 0; i < this.wiggleBones.length; i ++ ) {
			this.wiggleBones[ i ].update( dt );
		}

	}

	reset() {

		for ( let i = 0; i < this.wiggleBones.length; i ++ ) {
			this.wiggleBones[ i ].reset();
		}

	}

	setRestPose() {

		for ( let i = 0; i < this.wiggleBones.length; i ++ ) {
			this.wiggleBones[ i ].setRestPose();
		}

	}

	setParams( params = {} ) {

		Object.assign( this.options, params );
		this.enabled = this.options.enabled;

		const count = this.wiggleBones.length;
		for ( let i = 0; i < count; i ++ ) {
			const t = count > 1 ? i / ( count - 1 ) : 0;
			this.wiggleBones[ i ].setParams( {
				enabled: this.options.enabled,
				additive: this.options.additive,
				gravity: this.options.gravity,
				mass: this.options.mass,
				stiffness: this.options.stiffness + ( this.options.stiffnessEnd - this.options.stiffness ) * t,
				damping: this.options.damping + ( this.options.dampingEnd - this.options.damping ) * t,
				maxAngle: this.options.maxAngle + ( this.options.maxAngleEnd - this.options.maxAngle ) * t
			} );
		}

	}

	dispose() {

		for ( let i = 0; i < this.wiggleBones.length; i ++ ) {
			this.wiggleBones[ i ].dispose();
		}
		this.wiggleBones = [];
		this.bones = [];
		this.enabled = false;

	}

}
