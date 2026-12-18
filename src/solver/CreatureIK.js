import { Group, Vector3 } from 'three';
import { math } from '../math/Math.js';
import { Tools } from '../core/Tools.js';
import { IKSolver } from './IKSolver.js';
import { WiggleManager } from '../wiggle/WiggleManager.js';

export class CreatureIK {

	constructor( o ) {

		this.model = o.model || o.root || null;
		this.skeleton = o.skeleton || null;
		this.scene = o.scene || null;
		this.debug = Boolean( o.debug && this.scene );

		this._weight = 1;

		// Si seul `model` (Object3D) est fourni, on extrait son THREE.Skeleton
		if ( this.model && this.model.isObject3D && !this.skeleton ) {
			this.skeleton = this._findSkeleton( this.model );
		}

		// Si seul `skeleton` (THREE.Skeleton) est fourni, on remonte à l'Object3D racine via le premier os
		if ( this.skeleton && !this.model && this.skeleton.bones && this.skeleton.bones.length > 0 ) {
			let rootObj = this.skeleton.bones[ 0 ];
			while ( rootObj.parent && !rootObj.parent.isScene ) {
				rootObj = rootObj.parent;
			}
			this.model = rootObj;
		}

		if ( !this.model && !this.skeleton ) {
			Tools.error( 'CreatureIK: model (Object3D) or skeleton (THREE.Skeleton) is required.' );
			return;
		}

		this.solvers = {};
		this.targets = o.targets || {};
		//this._ownedGizmos = [];
		this.poles = o.poles || {};

		// WiggleManager reçoit explicitement le THREE.Skeleton (ou un fallback compatible)
		this.wiggle = new WiggleManager( this.skeleton || this._createSkeletonProxy( this.model ) );

		if ( o.chains ) {
			for ( const name in o.chains ) {
				this.addChain( name, o.chains[ name ] );
			}
		}

		if ( o.wiggleChains ) {
			for ( const name in o.wiggleChains ) {
				const cfg = o.wiggleChains[ name ];
				this.addWiggleChain( cfg.root || name, cfg, name );
			}
		}

		if ( o.wiggleBones ) {
			for ( const key in o.wiggleBones ) {
				const cfg = o.wiggleBones[ key ];
				this.addWiggle( cfg.bone || key, cfg, key );
			}
		}

	}

	_findSkeleton( object3D ) {

		let found = null;
		object3D.traverse( ( child ) => {
			if ( !found && child.isSkinnedMesh && child.skeleton ) {
				found = child.skeleton;
			}
		} );
		return found;

	}

	_createSkeletonProxy( object3D ) {

		const bones = [];
		object3D.traverse( ( child ) => {
			if ( child.isBone ) bones.push( child );
		} );
		return {
			bones,
			getBoneByName: ( name ) => bones.find( ( b ) => b.name === name ) || null
		};

	}

	_resolveBone( boneOrName ) {

		if ( !boneOrName ) return null;
		if ( boneOrName.isBone ) return boneOrName;

		const targetLower = boneOrName.toLowerCase();

		if ( this.skeleton && Array.isArray( this.skeleton.bones ) ) {
			const exact = this.skeleton.getBoneByName( boneOrName );
			if ( exact ) return exact;
			const fuzzy = this.skeleton.bones.find( ( b ) => b.name.toLowerCase() === targetLower );
			if ( fuzzy ) return fuzzy;
		}

		if ( this.model && this.model.isObject3D ) {
			let found = null;
			this.model.traverse( ( obj ) => {
				if ( !found && obj.isBone && obj.name.toLowerCase() === targetLower ) found = obj;
			} );
			if ( found ) return found;
		}

		return null;

	}

	addChain( name, config ) {

		const start = this._resolveBone( config.start );
		const end = this._resolveBone( config.end );

		if ( !start || !end ) {
			Tools.error( `CreatureIK: missing start or end bone for chain "${name}".` );
			return null;
		}

		let target = this.targets[ name ] || config.target || null;
		if ( !target ) {
			target = new Group();
			target.name = `${name}_target`;

			end.updateWorldMatrix( true, false );

			// Calcule la position de l'extrémité réelle de l'os (et non sa base)
			// pour que la chaîne parte exactement de sa pose de repos sans se replier sur elle-même
			const childBone = end.children.find( ( c ) => c.isBone );
			const tipLocal = childBone && childBone.position.lengthSq() > 0.0001
				? childBone.position.clone()
				: end.position.clone().normalize().multiplyScalar( end.position.length() || 0.1 );

			end.localToWorld( tipLocal );
			target.position.copy( tipLocal );

			// <-- Ajout targetOffset
			if ( config.targetOffset ) {
				if ( Array.isArray( config.targetOffset ) ) {
					target.position.add( new Vector3().fromArray( config.targetOffset ) );
				} else {
					target.position.add( config.targetOffset );
				}
			}
		}

		let pole = this.poles[ name ] || config.pole || null;
		if ( !pole && config.poleOffset ) {
			pole = new Group();
			pole.name = `${name}_pole`;

			const midBone = end.parent && end.parent !== start ? end.parent : start;
			midBone.updateWorldMatrix( true, false );
			midBone.getWorldPosition( pole.position );

			if ( Array.isArray( config.poleOffset ) ) {
				pole.position.add( new Vector3().fromArray( config.poleOffset ) );
			} else {
				pole.position.add( config.poleOffset );
			}
		}

		const solver = new IKSolver( {
			start,
			end,
			target,
			goal: pole,
			followBone: config.followBone ?? ( pole ? 'bone' : false ),
			angles: config.angles || [],
			ignore: config.ignore || [],
			lockEndRotation: config.lockEndRotation ?? false,
			weight: config.weight ?? 1.0,
			damping: config.damping ?? 0.1,
			iteration: config.iteration ?? 25,
			scene: this.scene,
			debug: false//;//this.debug
		} );

		this.solvers[ name ] = solver;
		this.targets[ name ] = target;
		if ( solver.goal ) this.poles[ name ] = solver.goal;

		if ( config.spring ) {
			solver._pendingSpring = config.spring;
			this.wiggle.addSpringSolver( solver, target, config.spring, `${name}_spring` );
		}

		/*if ( config.spring ) {
			this.wiggle.addSpringSolver( solver, target, config.spring );
		}*/

		return solver;

	}

	addWiggle( boneOrName, options ) {

		const bone = this._resolveBone( boneOrName );
		if ( !bone ) return null;
		return this.wiggle.addWiggle( bone, options );

	}

	addWiggleChain( rootBoneOrName, options ) {

		const rootBone = this._resolveBone( rootBoneOrName );
		if ( !rootBone ) return null;

		if ( Array.isArray( options.bones ) ) {
			options = {
				...options,
				bones: options.bones.map( ( b ) => this._resolveBone( b ) ).filter( Boolean )
			};
		}

		return this.wiggle.addWiggleChain( rootBone, options );

	}

	attachGizmo( gizmo ) {

		// 1. Remet solver.target sur l'Object3D initial avant ajout dans IKGizmo
		for ( const name in this.solvers ) {
			const solver = this.solvers[ name ];
			const st = this.wiggle.springTargets.find( ( s ) => s.chain === solver.chain );
			if ( st ) {
				solver.target = st.targetSource;
			}
		}

		// 2. Passe chaque solver individuellement pour éviter que gizmo.add(this) ne parcoure solvers + targets en double
		for ( const name in this.solvers ) {
			gizmo.add( this.solvers[ name ] );
		}

		// 3. Rebranche SpringTarget sur la poignée visuelle créée par IKGizmo
		for ( const name in this.solvers ) {
			const solver = this.solvers[ name ];
			this.targets[ name ] = solver.target;

			const st = this.wiggle.springTargets.find( ( s ) => s.chain === solver.chain );
			if ( st ) {
				st.targetSource = solver.target;
				solver.target = st.position;
				st.syncImmediate();
			}
		}

	}

	/*attachGizmo( gizmo ) {


		const rootGroup = gizmo.group || gizmo.root || gizmo;
		if ( rootGroup && Array.isArray( rootGroup.children ) ) {
			const namesToClean = new Set();
			for ( const name in this.solvers ) {
				namesToClean.add( `${name}_target` );
				namesToClean.add( `${name}_pole` );
			}
			for ( let i = rootGroup.children.length - 1; i >= 0; i -- ) {
				const child = rootGroup.children[ i ];
				if ( namesToClean.has( child.name ) ) {
					rootGroup.remove( child );
				}
			}
		}

		console.trace( 'attachGizmo appelé depuis :' );

		// Désactive l'affichage debug interne d'IKSolver pour éviter le doublon avec IKGizmo
		for ( const name in this.solvers ) {
			if ( this.solvers[ name ].setDebug ) {
				this.solvers[ name ].setDebug( false );
			}
		}

		// 0. Nettoie les éventuelles poignées déjà créées par cette instance dans gizmo.group
		const gizmoGroup = gizmo.group || gizmo;
		if ( gizmoGroup && this._attachedHandles ) {
			for ( const handle of this._attachedHandles ) {
				handle.traverse( ( c ) => {
					if ( c.geometry ) c.geometry.dispose();
					if ( c.material ) c.material.dispose();
				} );
				if ( handle.parent ) handle.parent.remove( handle );
			}
		}
		this._attachedHandles = [];

		// 1. Avant d'ajouter à IKGizmo, remet solver.target sur l'Object3D (target)
		// pour qu'IKGizmo attache sa poignée directement dessus sans créer de doublon
		for ( const name in this.solvers ) {
			const solver = this.solvers[ name ];
			const st = this.wiggle.springTargets.find( ( s ) => s.chain === solver.chain );
			if ( st ) {
				solver.target = st.targetSource;
			}
		}

		// 2. IKGizmo remplace solver.target par targetHandle (sa poignée visuelle)
		gizmo.add( this );

		// 3. Rebranche SpringTarget sur la poignée visuelle de IKGizmo et mémorise les poignées créées
		for ( const name in this.solvers ) {
			const solver = this.solvers[ name ];
			this.targets[ name ] = solver.target; // targetHandle
			if ( solver.target ) this._attachedHandles.push( solver.target );
			if ( solver.goal ) this._attachedHandles.push( solver.goal );

			const st = this.wiggle.springTargets.find( ( s ) => s.chain === solver.chain );
			if ( st ) {
				st.targetSource = solver.target; // Lit la position de targetHandle
				solver.target = st.position;     // Le solveur IK suit la position lissée par ressort
				st.syncImmediate();
			}
		}

	}*/

	/*attachGizmo( gizmo ) {

		// 1. Avant d'ajouter à IKGizmo, remet solver.target sur l'Object3D (target)
		// pour qu'IKGizmo attache sa poignée directement dessus sans créer de doublon
		for ( const name in this.solvers ) {
			const solver = this.solvers[ name ];
			const st = this.wiggle.springTargets.find( ( s ) => s.chain === solver.chain );
			if ( st ) {
				solver.target = st.targetSource;
			}
		}

		// 2. IKGizmo remplace solver.target par targetHandle (sa poignée visuelle)
		gizmo.add( this );

		// 3. Rebranche SpringTarget sur la poignée visuelle de IKGizmo
		for ( const name in this.solvers ) {
			const solver = this.solvers[ name ];
			this.targets[ name ] = solver.target; // targetHandle

			const st = this.wiggle.springTargets.find( ( s ) => s.chain === solver.chain );
			if ( st ) {
				st.targetSource = solver.target; // Lit la position de targetHandle
				solver.target = st.position;     // Le solveur IK suit la position lissée par ressort
				st.syncImmediate();
			}
		}

	}*/

	get weight(){
		return this._weight
	}

	set weight(v){
		this._weight = v;
		this.setWeight(this._weight)
	}

	setWeight( weight ) {

		const w = math.clamp( weight, 0, 1 );
		for ( const key in this.solvers ) {
			this.solvers[ key ].weight = w;
		}

	}

	setDamping( damping ) {

		const d = math.clamp( damping, 0, 0.99 );
		for ( const key in this.solvers ) {
			this.solvers[ key ].damping = d;
		}

	}

	update( dt = 0.016 ) {

		this.wiggle.updateTargets( dt );

		for ( const key in this.solvers ) {
			this.solvers[ key ].update( dt );
		}

		this.wiggle.updateBones( dt );

	}

	reset() {

		this.wiggle.reset();

	}

	/*dispose() {

		for ( const key in this.solvers ) {
			this.solvers[ key ].dispose();
		}
		this.solvers = {};
		this.wiggle.dispose();

	}*/

	dispose() {

		if ( this._attachedHandles ) {
			for ( const handle of this._attachedHandles ) {
				handle.traverse( ( c ) => {
					if ( c.geometry ) c.geometry.dispose();
					if ( c.material ) c.material.dispose();
				} );
				if ( handle.parent ) handle.parent.remove( handle );
			}
			this._attachedHandles = [];
		}

		for ( const key in this.solvers ) {
			this.solvers[ key ].dispose();
		}
		this.solvers = {};
		if ( this.wiggle && this.wiggle.dispose ) this.wiggle.dispose();

	}

}
