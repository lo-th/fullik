import { Vector3, Vector2, Matrix3 } from 'three';
import { Tools } from '../core/Tools.js';

const _v2Tmp = new Vector2();
const _v3Tmp = new Vector3();
const _xAxisTmp = new Vector3();
const _yAxisTmp = new Vector3();

export const math = {

	PI: Math.PI,
	toRad: Math.PI / 180,
	toDeg: 180 / Math.PI,
	pi90: Math.PI * 0.5,
	twoPI: Math.PI * 2,

	// Center point is b0.start; angle returned in Radians
	findAngle: ( b0, b1 ) => {

		let dx = b0.end.x - b1.end.x;
		let dy = b0.end.y - b1.end.y;
		const a = dx * dx + dy * dy;

		dx = b0.end.x - b0.start.x;
		dy = b0.end.y - b0.start.y;
		const b = dx * dx + dy * dy;

		dx = b1.end.x - b0.start.x;
		dy = b1.end.y - b0.start.y;
		const c = dx * dx + dy * dy;

		const denom = Math.sqrt( 4 * a * b );
		if ( denom === 0 ) return 0;

		const r = ( a + b - c ) / denom;
		let angle;
		if ( r <= -1 ) angle = Math.PI;
		else if ( r >= 1 ) angle = 0;
		else angle = Math.acos( r );

		const sign = b0.end.x * b1.end.y - b0.end.y * b1.end.x;
		return sign >= 0 ? angle : -angle;

	},

	clamp: ( v, min, max ) =>  v < min ? min : ( v > max ? max : v ),

	lerp: ( x, y, t ) => ( 1 - t ) * x + t * y,

	rand: ( low, high ) => low + Math.random() * ( high - low ),

	randInt: ( low, high ) => low + Math.floor( Math.random() * ( high - low + 1 ) ),

	nearEquals: ( a, b, tolerance ) => Math.abs( a - b ) <= tolerance,

	perpendicular: ( a, b ) => math.nearEquals( a.dot( b ), 0.0, 0.01 ),

	genPerpendicularVectorQuick: ( v, target = null ) => {

		const p = target || v.clone();
		return Math.abs( v.y ) < 0.99
			? p.set( -v.z, 0, v.x ).normalize()
			: p.set( 0, v.z, -v.y ).normalize();

	},

	genPerpendicularVectorFrisvad: ( v, target = null ) => {

		const nv = target || v.clone();
		if ( v.z < -0.9999999 ) return nv.set( 0, -1, 0 );
		const a = 1 / ( 1 + v.z );
		return nv.set( 1 - v.x * v.x * a, -v.x * v.y * a, -v.x ).normalize();

	},

	stretchVector: (v, dir, size) => v.clone().add( dir.clone().multiplyScalar( size )),

	// Rotation

	/*rotateXDegs: function ( v, angle ) { return v.clone().rotate( angle * math.toRad, 'X' ); },
	rotateYDegs: function ( v, angle ) { return v.clone().rotate( angle * math.toRad, 'Y' ); },
	rotateZDegs: function ( v, angle ) { return v.clone().rotate( angle * math.toRad, 'Z' ); },*/

	rotateXDegs: ( v, angle ) =>  math.rotateAboutAxis( v, angle * math.toRad, {x:1, y:0, z:0} ),
	rotateYDegs: ( v, angle ) =>  math.rotateAboutAxis( v, angle * math.toRad, {x:0, y:1, z:0} ),
	rotateZDegs: ( v, angle ) =>  math.rotateAboutAxis( v, angle * math.toRad, {x:0, y:0, z:1} ),

	// Distance

	withinManhattanDistance: function ( v1, v2, distance ) {

		if ( Math.abs( v2.x - v1.x ) > distance ) return false;
		if ( Math.abs( v2.y - v1.y ) > distance ) return false;
		if ( Math.abs( v2.z - v1.z ) > distance ) return false;
		return true;

	},

	manhattanDistanceBetween: ( v1, v2 ) => Math.abs( v2.x - v1.x ) + Math.abs( v2.y - v1.y ) + Math.abs( v2.z - v1.z ),

	distanceBetween: function ( v1, v2 ) {

		const dx = v2.x - v1.x;
		const dy = v2.y - v1.y;
		const dz = v1.z !== undefined ? v2.z - v1.z : 0;
		return Math.sqrt( dx * dx + dy * dy + dz * dz );

	},

	unwrapDeg: ( r ) => r - Math.floor( ( r + 180 ) / 360 ) * 360,
	unwrapRad: ( r ) => r - Math.floor( ( r + Math.PI ) / ( 2 * Math.PI ) ) * 2 * Math.PI,

	// ______________________________ 2D _____________________________

	rotateDegs: ( v, angle ) => math.rotate2D(v, angle * math.toRad ),

	validateDirectionUV: ( directionUV ) => {

		if ( directionUV.lengthSq() === 0 ) Tools.error( 'Vector direction unit vector cannot be zero.' );

	},

	validateLength: ( length ) => {

		if ( length < 0 ) Tools.error( 'Length must be greater than or equal to zero.' );

	},


	//////////////////////////////



	approximatelyEquals: ( a, b, t ) => {

		if ( t < 0 ) return false;
		const dz = a.z !== undefined ? Math.abs( a.z - b.z ) < t : true;
		return Math.abs( a.x - b.x ) < t && Math.abs( a.y - b.y ) < t && dz;

	},

	// --- Helpers 3D (remplacent V3 et M3.rotateAboutAxis) ---

	createRotationMatrix: ( referenceDirection, mtx ) => {

		const zAxis = referenceDirection;

		if ( Math.abs( zAxis.y ) > 0.9999 ) {
			_yAxisTmp.set( 0, 0, zAxis.y > 0 ? -1 : 1 );
		} else {
			_yAxisTmp.set( 0, 1, 0 );
		}

		_xAxisTmp.crossVectors( _yAxisTmp, zAxis ).normalize();
		_yAxisTmp.crossVectors( zAxis, _xAxisTmp ).normalize();

		return mtx.set(
			_xAxisTmp.x, _yAxisTmp.x, zAxis.x,
			_xAxisTmp.y, _yAxisTmp.y, zAxis.y,
			_xAxisTmp.z, _yAxisTmp.z, zAxis.z
		);

	},

	rotateAboutAxis: ( v, angle, axis, target = null ) => {

		const out = target ? target.copy( v ) : v.clone();
		return out.applyAxisAngle( axis, angle ).normalize();

	},

	limitAngle: ( v, base, max ) => {

		const cosMax = Math.cos( max );
		const dot = base.dot( v );
		if ( dot < cosMax ) {
			_v3Tmp.crossVectors( base, v );
			const lenSq = _v3Tmp.lengthSq();
			if ( lenSq > 1e-12 ) {
				_v3Tmp.multiplyScalar( 1 / Math.sqrt( lenSq ) );
				v.copy( base ).applyAxisAngle( _v3Tmp, max );
			}
		}
		return v;

	},

	constrainedUV: ( v, referenceAxis, rotationAxis, min, max ) => {

		const dot = math.clamp( referenceAxis.dot( v ), -1, 1 );
		const sign = _v3Tmp.crossVectors( referenceAxis, v ).dot( rotationAxis ) >= 0 ? 1 : -1;
		const angle = Math.acos( dot ) * sign;

		if ( angle > max ) v.copy( referenceAxis ).applyAxisAngle( rotationAxis, max );
		else if ( angle < min ) v.copy( referenceAxis ).applyAxisAngle( rotationAxis, min );
		return v;

	},

	/*limitAngle: ( v, base, max ) => {

		const angle = base.angleTo( v );
		if ( angle > max ) {
			_v3Tmp.crossVectors( base, v ).normalize();
			v.copy( base ).applyAxisAngle( _v3Tmp, max ).normalize();
		}
		return v;

	},

	constrainedUV: ( v, referenceAxis, rotationAxis, min, max ) => {

		const sign = _v3Tmp.crossVectors( referenceAxis, v ).dot( rotationAxis ) >= 0 ? 1 : -1;
		const angle = referenceAxis.angleTo( v ) * sign;

		if ( angle > max ) v.copy( referenceAxis ).applyAxisAngle( rotationAxis, max ).normalize();
		else if ( angle < min ) v.copy( referenceAxis ).applyAxisAngle( rotationAxis, min ).normalize();
		return v;

	},*/

	getSignedAngle2D: ( a, b ) => {

		const lenSq = a.lengthSq() * b.lengthSq();
		if ( lenSq === 0 ) return 0;
		const invLen = lenSq === 1 ? 1 : 1 / Math.sqrt( lenSq );
		const d = math.clamp( a.dot( b ) * invLen, -1, 1 );
		const angle = Math.acos( d );
		return ( a.x * b.y - a.y * b.x ) >= 0 ? angle : -angle;

	},

	/*getSignedAngle2D: ( a, b ) => {

		const denom = Math.sqrt( a.lengthSq() * b.lengthSq() );
		if ( denom === 0 ) return 0;
		const d = math.clamp( a.dot( b ) / denom, -1, 1 );
		const angle = Math.acos( d );
		return ( a.x * b.y - a.y * b.x ) >= 0 ? angle : -angle;

	},*/

	rotate2D: ( v, angle ) => {

		const cos = Math.cos( angle );
		const sin = Math.sin( angle );
		const x = v.x * cos - v.y * sin;
		const y = v.x * sin + v.y * cos;
		return v.set( x, y );

	},

	constrainedUV2D: ( v, baselineUV, min, max ) => {

		const angle = math.getSignedAngle2D( baselineUV, v );
		if ( angle > max ) math.rotate2D( v.copy( baselineUV ), max );
		else if ( angle < min ) math.rotate2D( v.copy( baselineUV ), min );
		return v;

	},

};
