import { Vector3, Quaternion } from 'three';
import { math } from '../math/Math.js';
import { Tools } from '../core/Tools.js';

export class LookAtIK {

	constructor( o ) {

		this.head = o.head || null;
		this.bones = o.bones || ( this.head ? [ this.head ] : new Array() );

		if ( this.bones.length === 0 ) {
			Tools.error( 'LookAtIK: at least a head bone or bones array is required.' );
			return;
		}

		this.head = this.bones[ this.bones.length - 1 ];
		this.target = o.target || null;

		this.forwardAxis = o.forwardAxis
			? o.forwardAxis.clone().normalize()
			: new Vector3( 0, 0, 1 );

		this.upAxis = o.upAxis
			? o.upAxis.clone().normalize()
			: new Vector3( 0, 1, 0 );

		this.maxYaw = o.maxYaw !== undefined ? o.maxYaw : 75;
		this.maxPitch = o.maxPitch !== undefined ? o.maxPitch : 50;
		this.fadeOutAngle = o.fadeOutAngle !== undefined ? o.fadeOutAngle : 135;

		this.weight = o.weight !== undefined ? math.clamp( o.weight, 0, 1 ) : 1.0;
		this.damping = o.damping !== undefined ? math.clamp( o.damping, 0, 0.99 ) : 0.15;

		const rawWeights = o.boneWeights || o.weights;
		if ( rawWeights && rawWeights.length === this.bones.length ) {
			const sum = rawWeights.reduce( ( a, b ) => a + b, 0 ) || 1;
			this.boneWeights = rawWeights.map( ( w ) => w / sum );
		} else {
			this.boneWeights = this._computeDefaultWeights( this.bones.length );
		}

		this._prevQuats = this.bones.map( ( b ) => b.quaternion.clone() );
		this._animQuat = new Quaternion();
		this._targetPos = new Vector3();
		this._headPos = new Vector3();
		this._worldForward = new Vector3();
		this._worldUp = new Vector3();
		this._worldRight = new Vector3();
		this._toTarget = new Vector3();
		this._clampedDir = new Vector3();
		this._deltaQuat = new Quaternion();
		this._worldQuat = new Quaternion();
		this._parentQuat = new Quaternion();
		this._yawQuat = new Quaternion();
		this._pitchQuat = new Quaternion();
		this._identityQuat = new Quaternion();

	}

	_computeDefaultWeights( count ) {

		if ( count === 1 ) return new Array( 1 ).fill( 1.0 );
		const weights = new Array( count );
		let sum = 0;
		for ( let i = 0; i < count; i ++ ) {
			const w = i + 1;
			weights[ i ] = w;
			sum += w;
		}
		for ( let i = 0; i < count; i ++ ) {
			weights[ i ] /= sum;
		}
		return weights;

	}

	update() {

		const count = this.bones.length;
		if ( count === 0 || !this.target ) return;

		if ( this.weight <= 0 ) {
			for ( let i = 0; i < count; i ++ ) {
				this._prevQuats[ i ].copy( this.bones[ i ].quaternion );
			}
			return;
		}

		if ( this.target.isObject3D ) {
			this.target.getWorldPosition( this._targetPos );
		} else {
			this._targetPos.copy( this.target );
		}

		this.head.updateWorldMatrix( true, false );
		this._headPos.setFromMatrixPosition( this.head.matrixWorld );
		this.head.getWorldQuaternion( this._worldQuat );

		this._worldForward.copy( this.forwardAxis ).applyQuaternion( this._worldQuat ).normalize();
		this._worldUp.copy( this.upAxis ).applyQuaternion( this._worldQuat ).normalize();
		this._worldRight.crossVectors( this._worldUp, this._worldForward ).normalize();

		this._toTarget.subVectors( this._targetPos, this._headPos );
		if ( this._toTarget.lengthSq() < 1e-8 ) return;
		this._toTarget.normalize();

		const totalAngleDeg = Math.acos( math.clamp( this._worldForward.dot( this._toTarget ), -1, 1 ) ) * math.toDeg;

		let effectiveWeight = this.weight;
		if ( totalAngleDeg > this.maxYaw ) {
			const fadeRange = Math.max( 1, this.fadeOutAngle - this.maxYaw );
			const factor = 1.0 - math.clamp( ( totalAngleDeg - this.maxYaw ) / fadeRange, 0, 1 );
			effectiveWeight *= factor;
		}

		const forwardDot = this._toTarget.dot( this._worldForward );
		const rightDot = this._toTarget.dot( this._worldRight );
		const upDot = this._toTarget.dot( this._worldUp );

		const maxYawRad = this.maxYaw * math.toRad;
		const maxPitchRad = this.maxPitch * math.toRad;

		const yaw = math.clamp( Math.atan2( rightDot, Math.max( 0.001, forwardDot ) ), -maxYawRad, maxYawRad );
		const pitch = math.clamp( -Math.asin( math.clamp( upDot, -1, 1 ) ), -maxPitchRad, maxPitchRad );

		this._yawQuat.setFromAxisAngle( this._worldUp, yaw );
		this._pitchQuat.setFromAxisAngle( this._worldRight, pitch );
		this._clampedDir.copy( this._worldForward ).applyQuaternion( this._pitchQuat ).applyQuaternion( this._yawQuat ).normalize();

		this._deltaQuat.setFromUnitVectors( this._worldForward, this._clampedDir );
		const dampFactor = 1.0 - this.damping;

		for ( let i = 0; i < count; i ++ ) {

			const bone = this.bones[ i ];
			const share = this.boneWeights[ i ] * effectiveWeight;

			this._animQuat.copy( bone.quaternion );

			if ( share > 1e-5 ) {
				bone.getWorldQuaternion( this._worldQuat );

				this._yawQuat.copy( this._identityQuat ).slerp( this._deltaQuat, share );
				this._worldQuat.premultiply( this._yawQuat );

				if ( bone.parent ) {
					bone.parent.getWorldQuaternion( this._parentQuat ).invert();
					this._worldQuat.premultiply( this._parentQuat );
				}

				this._animQuat.copy( this._worldQuat );
			}

			if ( this.damping > 0 ) {
				this._prevQuats[ i ].slerp( this._animQuat, dampFactor );
				bone.quaternion.copy( this._prevQuats[ i ] );
			} else {
				bone.quaternion.copy( this._animQuat );
				this._prevQuats[ i ].copy( this._animQuat );
			}

			bone.updateMatrixWorld( true );

		}

	}

}
