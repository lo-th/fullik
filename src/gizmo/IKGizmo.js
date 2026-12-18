import { Group, Raycaster, Vector2, Vector3, Quaternion } from 'three';

import { GizmoSprite } from './GizmoSprite.js';
import { LimbGizmo } from './LimbGizmo.js';


// Orchestrateur léger qui gère le Raycaster, TransformControls, la liste de LimbGizmo et les cibles libres (addTarget / applyCustomTargets).

export class IKGizmo {

	constructor( o ) {

		this.scene = o.scene;
		this.camera = o.camera || null;
		this.domElement = o.domElement || null;

		this.transformControls = o.transformControls || null;
		this.orbitControls = o.orbitControls || null;

		this.size = o.size || 0.08;
		this.group = new Group();
		this.group.name = 'IKGizmoGroup';
		if ( this.scene ) this.scene.add( this.group );

		this.limbs = [];
		this.handles = [];
		this.selectedHandle = null;
		this._customTargets = null;

		this._raycaster = new Raycaster();
		this._pointer = new Vector2();
		this._tmpPos = new Vector3();
		this._tmpQuat = new Quaternion();
		this._tmpInvQuat = new Quaternion();

		this._setupInteraction();

		if ( o.target ) this.add( o.target );

	}

	// Accepte un IKSolver, un HISolver, un BipedIK ou un CreatureIK
	add( item ) {

		if ( !item ) return this;

		if ( item.solvers ) {
			for ( const key in item.solvers ) {
				this._addSolver( item.solvers[ key ], key );
			}
		} else if ( item.isIKSolver || item.isHISolver ) {
			this._addSolver( item, item.name || 'limb' );
		}

		return this;

	}

	_addSolver( solver, label ) {

		if ( !solver || !solver.bones || solver.bones.length < 2 ) return;

		const limbGizmo = new LimbGizmo( solver, label, this.size );
		this.group.add( limbGizmo.group );
		this.limbs.push( limbGizmo );

		for ( let i = 0; i < limbGizmo.handles.length; i ++ ) {
			this.handles.push( limbGizmo.handles[ i ] );
		}

	}

	_setupInteraction() {

		if ( this.transformControls ) {
			this._onDraggingChanged = ( event ) => {
				if ( this.orbitControls ) this.orbitControls.enabled = !event.value;
				if ( event.value && this.selectedHandle?.userData.swivelControl ) {
					this.selectedHandle.userData.swivelControl.beginDrag();
				}
			};
			this.transformControls.addEventListener( 'dragging-changed', this._onDraggingChanged );

			this._onObjectChange = () => {
				if ( !this.selectedHandle ) return;
				for ( let i = 0; i < this.limbs.length; i ++ ) {
					if ( this.limbs[ i ].onHandleChange( this.selectedHandle ) ) break;
				}
			};
			this.transformControls.addEventListener( 'objectChange', this._onObjectChange );
		}

		if ( this.domElement && this.camera ) {
			this._onPointerDown = ( event ) => {
				if ( !this.group.visible ) return;

				const rect = this.domElement.getBoundingClientRect();
				this._pointer.x = ( ( event.clientX - rect.left ) / rect.width ) * 2 - 1;
				this._pointer.y = -( ( event.clientY - rect.top ) / rect.height ) * 2 + 1;

				this._raycaster.setFromCamera( this._pointer, this.camera );
				const hits = this._raycaster.intersectObjects( this.handles, false );

				if ( hits.length > 0 ) {
					this.select( hits[ 0 ].object );
				}
			};
			this.domElement.addEventListener( 'pointerdown', this._onPointerDown );
		}

	}

	select( handle ) {

		this.selectedHandle = handle || null;
		if ( !this.transformControls ) return;

		if ( this.selectedHandle ) {
			if ( this.selectedHandle.userData.swivelControl ) {
				this.selectedHandle.userData.swivelControl.beginDrag();
				this.transformControls.setMode( 'rotate' );
				this.transformControls.setSpace( 'local' );
				this.transformControls.showX = false;
				this.transformControls.showY = false;
				this.transformControls.showZ = true;
			} else {
				this.transformControls.setMode( 'translate' );
				this.transformControls.setSpace( 'world' );
				this.transformControls.showX = true;
				this.transformControls.showY = true;
				this.transformControls.showZ = true;
			}
			this.transformControls.attach( this.selectedHandle );
		} else {
			this.transformControls.detach();
		}

	}

	set visible( b ) {
		this.setVisible( b );
	}

	get visible() {
		return this.group.visible;
	}

	setVisible( visible ) {

		this.group.visible = visible;
		if ( !visible && this.transformControls ) {
			this.transformControls.detach();
		}

	}

	update() {

		if ( !this.group.visible ) return;

		for ( let i = 0; i < this.limbs.length; i ++ ) {
			this.limbs[ i ].update( this.selectedHandle );
		}

		if ( this._customTargets ) {
			for ( const item of this._customTargets ) {
				if ( item.isBone ) continue;
				if ( this.selectedHandle === item.handle ) {
					item.target.position.copy( item.handle.position );
					item.target.quaternion.copy( item.handle.quaternion );
				} else {
					item.handle.position.copy( item.target.position );
					item.handle.quaternion.copy( item.target.quaternion );
				}
			}
		}

	}

	addTarget( targetObj, options = {} ) {

		const size = options.size ?? this.size ?? 0.08;
		const color = options.color ?? 0x00ffff;
		const shape = options.shape ?? 'circle';

		const handle = GizmoSprite.create( color, size * 2.6, shape );
		handle.name = options.name || 'customTarget';
		handle.userData.ikTarget = targetObj;
		handle.userData.baseColor = color;

		targetObj.updateWorldMatrix( true, false );
		targetObj.getWorldPosition( handle.position );
		targetObj.getWorldQuaternion( handle.quaternion );

		this.group.add( handle );
		this.handles.push( handle );

		if ( !this._customTargets ) this._customTargets = [];
		this._customTargets.push( {
			target: targetObj,
			handle: handle,
			isBone: options.isBone ?? targetObj.isBone,
			posOffset: new Vector3(),
			quatOffset: new Quaternion()
		} );

		return handle;

	}

	applyCustomTargets() {

		if ( !this._customTargets ) return;

		const basePos = this._tmpPos;
		const baseQuat = this._tmpQuat;
		const invQuat = this._tmpInvQuat;

		for ( const item of this._customTargets ) {
			if ( !item.isBone ) continue;

			const bone = item.target;
			bone.updateWorldMatrix( true, false );
			bone.getWorldPosition( basePos );
			bone.getWorldQuaternion( baseQuat );

			if ( this.selectedHandle === item.handle ) {
				item.posOffset.subVectors( item.handle.position, basePos );
				invQuat.copy( baseQuat ).invert();
				item.quatOffset.copy( item.handle.quaternion ).multiply( invQuat );
			} else {
				item.handle.position.copy( basePos ).add( item.posOffset );
				item.handle.quaternion.copy( item.quatOffset ).multiply( baseQuat );
			}

			basePos.add( item.posOffset );
			if ( bone.parent ) {
				bone.parent.worldToLocal( basePos );
				bone.parent.getWorldQuaternion( invQuat ).invert();
				bone.quaternion.copy( invQuat ).multiply( item.quatOffset ).multiply( baseQuat );
			} else {
				bone.quaternion.copy( item.quatOffset ).multiply( baseQuat );
			}
			bone.position.copy( basePos );
		}

	}

	resetCustomOffsets() {

		if ( !this._customTargets ) return;
		for ( const item of this._customTargets ) {
			item.posOffset.set( 0, 0, 0 );
			item.quatOffset.identity();
		}

	}

	dispose() {

		if ( this._onObjectChange && this.transformControls ) {
			this.transformControls.removeEventListener( 'objectChange', this._onObjectChange );
		}
		if ( this.transformControls ) {
			this.transformControls.detach();
			if ( this._onDraggingChanged ) {
				this.transformControls.removeEventListener( 'dragging-changed', this._onDraggingChanged );
			}
		}
		if ( this.domElement && this._onPointerDown ) {
			this.domElement.removeEventListener( 'pointerdown', this._onPointerDown );
		}

		for ( let i = 0; i < this.limbs.length; i ++ ) {
			this.limbs[ i ].dispose();
		}

		if ( this.scene ) this.scene.remove( this.group );

		this.limbs = [];
		this.handles = [];
		this.selectedHandle = null;

	}

}
