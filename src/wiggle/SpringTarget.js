import { Vector3 } from 'three';
import { Spring } from '../math/Spring.js';

const _rawTarget = new Vector3();

export class SpringTarget {

	constructor( chain, targetSource, options = {} ) {

		this.chain = chain;
		this.targetSource = targetSource; // THREE.Object3D (ex: poignée IKGizmo)
		this.position = new Vector3();

		const cfg = {
			stiffness: options.stiffness ?? 120,
			damping: options.damping ?? 14,
			mass: options.mass ?? 1
		};

		this.springX = new Spring( cfg );
		this.springY = new Spring( cfg );
		this.springZ = new Spring( cfg );

		this.options = {
			stiffness: cfg.stiffness,
			damping: cfg.damping,
			mass: cfg.mass
		};

		this._initialized = false;
		this.syncImmediate();

	}

	_readSource( out ) {

		if ( this.targetSource.isObject3D ) {
			this.targetSource.getWorldPosition( out );
		} else {
			out.copy( this.targetSource );
		}
		return out;

	}

	syncImmediate() {

		this._readSource( this.position );
		this.springX.reset( this.position.x );
		this.springY.reset( this.position.y );
		this.springZ.reset( this.position.z );
		this._initialized = true;

	}

	setParams( params = {} ) {

		Object.assign( this.options, params );

		if ( params.stiffness !== undefined ) {
			this.springX.stiffness = this.springY.stiffness = this.springZ.stiffness = params.stiffness;
		}
		if ( params.damping !== undefined ) {
			this.springX.damping = this.springY.damping = this.springZ.damping = params.damping;
		}
		if ( params.mass !== undefined ) {
			const m = Math.max( params.mass, 0.0001 );
			this.springX.mass = this.springY.mass = this.springZ.mass = m;
		}

	}

	update( dt = 0.016 ) {

		// ✅ Lit dans _rawTarget sans écraser this.position !
		this._readSource( _rawTarget );

		if ( !this._initialized ) {
			this.syncImmediate();
			return this.position;
		}

		this.springX.setTarget( _rawTarget.x );
		this.springY.setTarget( _rawTarget.y );
		this.springZ.setTarget( _rawTarget.z );

		this.position.set(
			this.springX.step( dt ),
			this.springY.step( dt ),
			this.springZ.step( dt )
		);

		return this.position;

	}

}