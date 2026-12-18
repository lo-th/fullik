import { Vector2, Vector3, MeshBasicMaterial, UniformsUtils, ShaderLib, PlaneGeometry, Object3D, Color, CylinderGeometry, MeshStandardMaterial, SphereGeometry, InstancedMesh, Matrix3, Quaternion, Group, Raycaster, LineSegments, EdgesGeometry, LineBasicMaterial, BufferGeometry, Float32BufferAttribute, CanvasTexture, SpriteMaterial, Sprite, TorusGeometry, Mesh, CircleGeometry, DoubleSide, Line, LineDashedMaterial, OctahedronGeometry, BufferAttribute } from 'three';
export { Vector2 as V2, Vector3 as V3 } from 'three';

const Tools = {

	error: function (str) {

		console.error( str );

	},


};

new Vector2();
const _v3Tmp = new Vector3();
const _xAxisTmp = new Vector3();
const _yAxisTmp = new Vector3();

const math = {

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

class Spring {

	constructor( config = {} ) {

		this.fromValue = config.fromValue ?? 0;
		this.toValue = config.toValue ?? 1;
		this.stiffness = config.stiffness ?? 100;
		this.damping = config.damping ?? 10;
		this.mass = Math.max( config.mass ?? 1, 0.0001 );
		this.initialVelocity = config.initialVelocity ?? 0;
		this.overshootClamping = config.overshootClamping ?? false;
		this.allowsOverdamping = config.allowsOverdamping ?? false;
		this.restVelocityThreshold = config.restVelocityThreshold ?? 0.0001;
		this.restDisplacementThreshold = config.restDisplacementThreshold ?? 0.00001;
		this.maxVelocity = config.maxVelocity ?? Infinity;

		this.currentValue = this.fromValue;
		this.currentVelocity = this.initialVelocity;
		this.isAnimating = false;

	}

	start() {

		if ( this.fromValue !== this.toValue || this.initialVelocity !== 0 ) {
			this.currentValue = this.fromValue;
			this.currentVelocity = this.initialVelocity;
			this.isAnimating = true;
		}
		return this;

	}

	stop() {

		this.isAnimating = false;
		return this;

	}

	reset( value = 0 ) {

		this.fromValue = value;
		this.toValue = value;
		this.initialVelocity = 0;
		this.currentValue = value;
		this.currentVelocity = 0;
		this.isAnimating = false;
		return this;

	}

	setTarget( toValue, config = null ) {

		if ( config ) {
			if ( config.stiffness !== undefined ) this.stiffness = config.stiffness;
			if ( config.damping !== undefined ) this.damping = config.damping;
			if ( config.mass !== undefined ) this.mass = Math.max( config.mass, 0.0001 );
		}

		// ✅ Ne réinitialise PLUS springTime ni fromValue : la cible évolue en continu !
		this.toValue = toValue;
		if ( Math.abs( toValue - this.currentValue ) > this.restDisplacementThreshold || Math.abs( this.currentVelocity ) > this.restVelocityThreshold ) {
			this.isAnimating = true;
		}
		return this;

	}

	step( dt = 0.016 ) {

		if ( !this.isAnimating ) return this.currentValue;

		const safeDt = Math.min( Math.max( dt, 0.0001 ), 0.033 );
		const substeps = 4;
		const subDt = safeDt / substeps;

		const k = this.stiffness;
		const c = this.damping;
		const m = this.mass;
		const target = this.toValue;

		for ( let i = 0; i < substeps; i ++ ) {

			const displacement = this.currentValue - target;
			const force = -k * displacement - c * this.currentVelocity;
			const accel = force / m;

			this.currentVelocity += accel * subDt;
			this.currentVelocity = Math.max( -this.maxVelocity, Math.min( this.maxVelocity, this.currentVelocity ) );
			this.currentValue += this.currentVelocity * subDt;

		}

		if ( Math.abs( this.currentVelocity ) <= this.restVelocityThreshold && Math.abs( target - this.currentValue ) <= this.restDisplacementThreshold ) {
			this.currentValue = target;
			this.currentVelocity = 0;
			this.isAnimating = false;
		}

		return this.currentValue;

	}

}

/*
 * A list of constants built-in for
 * the Fik engine.
 */

const REVISION = '2.0.0';

const PRECISION = 0.001;
const PRECISION_DEG = 0.01;
const MAX_VALUE = Infinity;

// chain Basebone Constraint Type

const NONE = 1; // No constraint
// 3D
const GLOBAL_ROTOR = 2;// World-space rotor constraint
const GLOBAL_HINGE = 3;// World-space hinge constraint
const LOCAL_ROTOR = 4;// Rotor constraint in the coordinate space of (i.e. relative to) the direction of the connected bone
const LOCAL_HINGE = 5;// Hinge constraint in the coordinate space of (i.e. relative to) the direction of the connected bone

// 2D
const GLOBAL_ABSOLUTE = 6; // Constrained about a world-space direction
const LOCAL_RELATIVE = 7; // Constrained about the direction of the connected bone
const LOCAL_ABSOLUTE = 8; // Constrained about a direction with relative to the direction of the connected bone

// joint Type
const J_BALL = 10;
const J_LOCAL = 11;
const J_GLOBAL = 12;

const START = 20;
const END = 21;

// Define world-space axis

const X_AXE = new Vector3( 1, 0, 0 );
const Y_AXE = new Vector3( 0, 1, 0 );
const Z_AXE = new Vector3( 0, 0, 1 );

const X_NEG = new Vector3( -1, 0, 0 );
const Y_NEG = new Vector3( 0, -1, 0 );
const Z_NEG = new Vector3( 0, 0, -1 );

// Define world-space 2D cardinal axes

const UP = new Vector2( 0, 1 );
const DOWN = new Vector2( 0, -1 );
const LEFT = new Vector2( -1, 0 );
const RIGHT = new Vector2( 1, 0 );

class Joint2D {

    constructor( clockwise, antiClockwise, coordSystem ) {

        this.isJoint2D = true;

        this.coordinateSystem = coordSystem || J_LOCAL;

        if ( clockwise < 0 ) clockwise *= -1;

        this.min = clockwise !== undefined ? -this.validateAngle( clockwise ) * math.toRad : -math.PI;
        this.max = antiClockwise !== undefined ? this.validateAngle( antiClockwise ) * math.toRad : math.PI;

    }

    clone() {

        const j = new this.constructor();
        j.coordinateSystem = this.coordinateSystem;
        j.max = this.max;
        j.min = this.min;
        return j;

    }

    validateAngle( a ) {

        return a < 0 ? 0 : ( a > 180 ? 180 : a );

    }

    // SET

    set( joint ) {

        this.max = joint.max;
        this.min = joint.min;
        this.coordinateSystem = joint.coordinateSystem;

    }

    setClockwiseConstraintDegs( angle ) {

        if ( angle < 0 ) angle *= -1;
        this.min = -( this.validateAngle( angle ) * math.toRad );

    }

    setAnticlockwiseConstraintDegs( angle ) {

        this.max = this.validateAngle( angle ) * math.toRad;

    }

    setConstraintCoordinateSystem( coordSystem ) {

        this.coordinateSystem = coordSystem;

    }

    // GET

    getConstraintCoordinateSystem() {

        return this.coordinateSystem;

    }

}

//import { V2 } from '../math/V2.js';

class Bone2D {

    constructor( Start, End, directionUV, length, clockwiseDegs, anticlockwiseDegs, color ) {

        this.isBone2D = true;

        this.start = new Vector2();
        this.end = new Vector2();
        this.length = length || 0;

        this.joint = new Joint2D( clockwiseDegs, anticlockwiseDegs );

        this.globalConstraintUV = new Vector2( 1, 0 );
        this.boneConnectionPoint = END;

        this.color = color || null;
        this.name = '';

        if ( Start ) this.setStartLocation( Start );

        if ( End ) {

            this.setEndLocation( End );
            if ( this.length === 0 ) this.length = this.getLength();

        } else if ( directionUV ) {

            this.end.copy( directionUV ).normalize().multiplyScalar( this.length ).add( this.start );

        }

    }

    clone() {

        const b = new Bone2D( this.start, this.end );
        b.length = this.length;
        b.globalConstraintUV.copy( this.globalConstraintUV );
        b.boneConnectionPoint = this.boneConnectionPoint;
        b.joint = this.joint.clone();
        b.color = this.color;
        b.name = this.name;
        return b;

    }

    // SET

    setName( name ) {

        this.name = name;

    }

    setColor( c ) {

        this.color = c;

    }

    setBoneConnectionPoint( bcp ) {

        this.boneConnectionPoint = bcp;

    }

    setStartLocation( v ) {

        this.start.copy( v );

    }

    setEndLocation( v ) {

        this.end.copy( v );

    }

    setLength( length ) {

        if ( length > 0 ) this.length = length;

    }

    // Alias rétrocompatible
    setLengt( length ) {

        this.setLength( length );

    }

    setGlobalConstraintUV( v ) {

        this.globalConstraintUV.copy( v );

    }

    // SET JOINT

    setJoint( joint ) {

        this.joint = joint;

    }

    setClockwiseConstraintDegs( angleDegs ) {

        this.joint.setClockwiseConstraintDegs( angleDegs );

    }

    setAnticlockwiseConstraintDegs( angleDegs ) {

        this.joint.setAnticlockwiseConstraintDegs( angleDegs );

    }

    setJointConstraintCoordinateSystem( coordSystem ) {

        this.joint.setConstraintCoordinateSystem( coordSystem );

    }

    // GET

    getGlobalConstraintUV() {

        return this.globalConstraintUV;

    }

    getBoneConnectionPoint() {

        return this.boneConnectionPoint;

    }

    getDirectionUV( target = new Vector2() ) {

        return target.subVectors( this.end, this.start ).normalize();

    }

    getLength() {

        return this.start.distanceTo( this.end );

    }

}

// Vecteurs temporaires partagés pour zéro allocation dans solveIK
const _dir$2 = new Vector2();
const _base = new Vector2();
const _pos$1 = new Vector2();

class Chain2D {

    constructor( color ) {

        this.isChain2D = true;
        this.tmpTarget = new Vector2();

        this.bones = [];
        this.name = '';

        this.solveDistanceThreshold = 1.0;
        this.minIterationChange = 0.01;
        this.maxIteration = 15;
        this.precision = 0.001;

        this.chainLength = 0;
        this.numBones = 0;

        this.baseLocation = new Vector2();
        this.fixedBaseMode = true;

        this.baseboneConstraintType = NONE;

        this.baseboneConstraintUV = new Vector2();
        this.baseboneRelativeConstraintUV = new Vector2();

        this.lastTargetLocation = new Vector2( MAX_VALUE, MAX_VALUE );
        this.lastBaseLocation = new Vector2( MAX_VALUE, MAX_VALUE );

        this.boneConnectionPoint = END;

        this.currentSolveDistance = MAX_VALUE;
        this.connectedChainNumber = -1;
        this.connectedBoneNumber = -1;

        this.color = color || 0xFFFFFF;

        this.embeddedTarget = new Vector2();
        this.useEmbeddedTarget = false;

        this._startingBones = [];
        this._bestBones = [];

    }

    clone() {

        const c = new this.constructor();

        c.solveDistanceThreshold = this.solveDistanceThreshold;
        c.minIterationChange = this.minIterationChange;
        c.maxIteration = this.maxIteration;
        c.precision = this.precision;

        c.bones = this.cloneBones();
        c.baseLocation.copy( this.baseLocation );
        c.lastTargetLocation.copy( this.lastTargetLocation );
        c.lastBaseLocation.copy( this.lastBaseLocation );

        if ( this.baseboneConstraintType !== NONE ) {
            c.baseboneConstraintUV.copy( this.baseboneConstraintUV );
            c.baseboneRelativeConstraintUV.copy( this.baseboneRelativeConstraintUV );
        }

        c.fixedBaseMode = this.fixedBaseMode;
        c.chainLength = this.chainLength;
        c.numBones = this.numBones;
        c.currentSolveDistance = this.currentSolveDistance;

        c.boneConnectionPoint = this.boneConnectionPoint;
        c.connectedChainNumber = this.connectedChainNumber;
        c.connectedBoneNumber = this.connectedBoneNumber;
        c.baseboneConstraintType = this.baseboneConstraintType;

        c.color = this.color;

        c.embeddedTarget = this.embeddedTarget.clone();
        c.useEmbeddedTarget = this.useEmbeddedTarget;

        return c;

    }

    clear() {

        let i = this.numBones;
        while ( i -- ) this.removeBone( i );
        this._startingBones.length = 0;
        this._bestBones.length = 0;

    }

    addBone( bone ) {

        if ( bone.color === null ) bone.setColor( this.color );

        this.bones.push( bone );

        if ( this.numBones === 0 ) {
            this.baseLocation.copy( bone.start );
            bone.getDirectionUV( this.baseboneConstraintUV );
        }

        this.numBones ++;
        this.updateChainLength();

    }

    removeBone( id ) {

        if ( id < this.numBones ) {
            this.bones.splice( id, 1 );
            this.numBones --;
            this.updateChainLength();
        }

    }

    addConsecutiveBone( directionUV, length, clockwiseDegs, anticlockwiseDegs, color ) {

        if ( this.numBones === 0 ) {
            Tools.error( 'Chain is empty! Need first bone.' );
            return;
        }

        if ( directionUV.isBone2D ) {

            const bone = directionUV;
            bone.getDirectionUV( _dir$2 );
            math.validateDirectionUV( _dir$2 );

            const len = bone.length;
            math.validateLength( len );

            const prevBoneEnd = this.bones[ this.numBones - 1 ].end;

            bone.setStartLocation( prevBoneEnd );
            bone.end.copy( prevBoneEnd ).addScaledVector( _dir$2, len );

            this.addBone( bone );

        } else if ( directionUV.isVector2 ) {

            color = color || this.color;

            math.validateDirectionUV( directionUV );
            math.validateLength( length );

            const prevBoneEnd = this.bones[ this.numBones - 1 ].end;

            this.addBone( new Bone2D( prevBoneEnd, null, directionUV, length, clockwiseDegs, anticlockwiseDegs, color ) );

        }

    }
    getBoneConnectionPoint() { return this.boneConnectionPoint; }
    getConnectedBoneNumber() { return this.connectedBoneNumber; }
    getConnectedChainNumber() { return this.connectedChainNumber; }
    getEmbeddedTarget() { return this.embeddedTarget; }
    getBaseboneConstraintType() { return this.baseboneConstraintType; }

    getBaseboneConstraintUV() {

        if ( this.baseboneConstraintType !== NONE ) return this.baseboneConstraintUV;

    }

    getBaseLocation() { return this.bones[ 0 ].start; }
    getEffectorLocation() { return this.bones[ this.numBones - 1 ].end; }
    getLastTargetLocation() { return this.lastTargetLocation; }

    getLiveChainLength() {

        let lng = 0;
        let i = this.numBones;
        while ( i -- ) lng += this.bones[ i ].getLength();
        return lng;

    }

    setColor( color ) {

        this.color = color;
        let i = this.numBones;
        while ( i -- ) this.bones[ i ].setColor( this.color );

    }

    setBaseboneRelativeConstraintUV( constraintUV ) { this.baseboneRelativeConstraintUV.copy( constraintUV ); }
    setConnectedBoneNumber( boneNumber ) { this.connectedBoneNumber = boneNumber; }
    setConnectedChainNumber( chainNumber ) { this.connectedChainNumber = chainNumber; }
    setBoneConnectionPoint( point ) { this.boneConnectionPoint = point; }

    setBaseboneConstraintUV( constraintUV ) {

        math.validateDirectionUV( constraintUV );
        this.baseboneConstraintUV.copy( constraintUV ).normalize();

    }

    setBaseLocation( baseLocation ) { this.baseLocation.copy( baseLocation ); }
    setBaseboneConstraintType( value ) { this.baseboneConstraintType = value; }

    setFixedBaseMode( value ) {

        if ( !value && this.connectedChainNumber !== -1 ) return;
        if ( this.baseboneConstraintType === GLOBAL_ABSOLUTE && !value ) return;
        this.fixedBaseMode = value;

    }

    setMaxIterationAttempts( maxIteration ) { if ( maxIteration >= 1 ) this.maxIteration = maxIteration; }
    setMinIterationChange( minIterationChange ) { if ( minIterationChange >= 0 ) this.minIterationChange = minIterationChange; }
    setSolveDistanceThreshold( solveDistance ) { if ( solveDistance >= 0 ) this.solveDistanceThreshold = solveDistance; }

    solveForEmbeddedTarget() {

        if ( this.useEmbeddedTarget ) return this.solveForTarget( this.embeddedTarget );

    }

    resetTarget() {

        this.lastBaseLocation.set( MAX_VALUE, MAX_VALUE );
        this.currentSolveDistance = MAX_VALUE;

    }

    _syncBuffer( buffer ) {

        const bones = this.bones;
        const n = this.numBones;
        while ( buffer.length < n ) {
            buffer.push( { start: new Vector2(), end: new Vector2() } );
        }
        for ( let i = 0; i < n; i ++ ) {
            buffer[ i ].start.copy( bones[ i ].start );
            buffer[ i ].end.copy( bones[ i ].end );
        }

    }

    _restoreBuffer( buffer ) {

        const n = this.numBones;
        if ( !buffer || buffer.length < n ) return;

        const bones = this.bones;
        for ( let i = 0; i < n; i ++ ) {
            bones[ i ].start.copy( buffer[ i ].start );
            bones[ i ].end.copy( buffer[ i ].end );
        }

    }

    solveForTarget( t ) {

        const n = this.numBones;
        if ( n === 0 ) return 0;

        this.tmpTarget.set( t.x, t.y );
        const p = this.precision;

        const isSameBaseLocation = math.approximatelyEquals( this.lastBaseLocation, this.baseLocation, p );

        if ( math.approximatelyEquals( this.lastTargetLocation, this.tmpTarget, p ) && isSameBaseLocation ) {
            return this.currentSolveDistance;
        }

        this._syncBuffer( this._startingBones );

        const startingDistanceSq = isSameBaseLocation
            ? this.bones[ n - 1 ].end.distanceToSquared( this.tmpTarget )
            : MAX_VALUE;

        const thresholdSq = this.solveDistanceThreshold * this.solveDistanceThreshold;
        const minChangeSq = this.minIterationChange * this.minIterationChange;

        let bestSolveDistanceSq = MAX_VALUE;
        let lastPassSolveDistanceSq = MAX_VALUE;
        let solveDistanceSq;
        let i = this.maxIteration;

        while ( i -- ) {

            solveDistanceSq = this.solveIK( this.tmpTarget );

            if ( solveDistanceSq < bestSolveDistanceSq ) {

                bestSolveDistanceSq = solveDistanceSq;
                this._syncBuffer( this._bestBones );

                if ( solveDistanceSq <= thresholdSq ) break;

            } else {

                if ( Math.abs( solveDistanceSq - lastPassSolveDistanceSq ) < minChangeSq ) break;

            }

            lastPassSolveDistanceSq = solveDistanceSq;

        }

        if ( bestSolveDistanceSq < startingDistanceSq ) {
            this.currentSolveDistance = Math.sqrt( bestSolveDistanceSq );
            this._restoreBuffer( this._bestBones );
        } else {
            this.currentSolveDistance = startingDistanceSq === MAX_VALUE ? MAX_VALUE : Math.sqrt( startingDistanceSq );
            this._restoreBuffer( this._startingBones );
        }

        this.lastBaseLocation.copy( this.baseLocation );
        this.lastTargetLocation.copy( this.tmpTarget );

        return this.currentSolveDistance;

    }
    solveIK( target ) {

        const n = this.numBones;
        if ( n === 0 ) return 0;

        const bones = this.bones;
        const lastIdx = n - 1;
        let bone, boneLength, nextBone;

        // ---------- Forward pass from end effector to base -----------
        let i = n;

        while ( i -- ) {

            bone = bones[ i ];
            boneLength = bone.length;

            if ( i !== lastIdx ) {

                nextBone = bones[ i + 1 ];

                bone.getDirectionUV( _dir$2 ).negate();

                if ( bone.joint.coordinateSystem === J_LOCAL ) {
                    nextBone.getDirectionUV( _base ).negate();
                } else {
                    _base.copy( bone.getGlobalConstraintUV() ).negate();
                }

                math.constrainedUV2D( _dir$2, _base, nextBone.joint.min, nextBone.joint.max );

                _pos$1.copy( bone.end ).addScaledVector( _dir$2, boneLength );
                bone.setStartLocation( _pos$1 );

                if ( i > 0 ) bones[ i - 1 ].setEndLocation( _pos$1 );

            } else {

                bone.setEndLocation( target );
                bone.getDirectionUV( _dir$2 ).negate();

                if ( i > 0 ) {

                    if ( bone.joint.coordinateSystem === J_LOCAL ) {
                        bones[ i - 1 ].getDirectionUV( _base ).negate();
                    } else {
                        _base.copy( bone.getGlobalConstraintUV() ).negate();
                    }
                    math.constrainedUV2D( _dir$2, _base, bone.joint.min, bone.joint.max );

                } else if ( bone.joint.coordinateSystem !== J_LOCAL ) {
                    _base.copy( bone.getGlobalConstraintUV() ).negate();
                    math.constrainedUV2D( _dir$2, _base, bone.joint.min, bone.joint.max );
                }

                _pos$1.copy( bone.end ).addScaledVector( _dir$2, boneLength );
                bone.setStartLocation( _pos$1 );

                if ( i > 0 ) bones[ i - 1 ].setEndLocation( _pos$1 );

            }

        }

        // ---------- Backward pass from base to end effector -----------
        for ( i = 0; i < n; i ++ ) {

            bone = bones[ i ];
            boneLength = bone.length;

            if ( i !== 0 ) {

                bone.getDirectionUV( _dir$2 );
                if ( bone.joint.coordinateSystem === J_LOCAL ) {
                    bones[ i - 1 ].getDirectionUV( _base );
                } else {
                    _base.copy( bone.getGlobalConstraintUV() );
                }

                math.constrainedUV2D( _dir$2, _base, bone.joint.min, bone.joint.max );
                _pos$1.copy( bone.start ).addScaledVector( _dir$2, boneLength );
                bone.setEndLocation( _pos$1 );
                if ( i < lastIdx ) bones[ i + 1 ].setStartLocation( _pos$1 );

            } else {

                if ( this.fixedBaseMode ) {
                    bone.setStartLocation( this.baseLocation );
                } else {
                    bone.getDirectionUV( _dir$2 );
                    _pos$1.copy( bone.end ).addScaledVector( _dir$2, -boneLength );
                    bone.setStartLocation( _pos$1 );
                }
                bone.getDirectionUV( _dir$2 );

                if ( this.baseboneConstraintType === NONE ) {
                    _pos$1.copy( bone.start ).addScaledVector( _dir$2, boneLength );
                    bone.setEndLocation( _pos$1 );
                    if ( n > 1 ) bones[ 1 ].setStartLocation( _pos$1 );
                } else {
                    _base.copy(
                        this.baseboneConstraintType === LOCAL_ABSOLUTE
                            ? this.baseboneRelativeConstraintUV
                            : this.baseboneConstraintUV
                    );
                    math.constrainedUV2D( _dir$2, _base, bone.joint.min, bone.joint.max );
                    _pos$1.copy( bone.start ).addScaledVector( _dir$2, boneLength );
                    bone.setEndLocation( _pos$1 );
                    if ( n > 1 ) bones[ 1 ].setStartLocation( _pos$1 );
                }

            }

        }

        this.lastTargetLocation.copy( target );
        return bones[ lastIdx ].end.distanceToSquared( target );

    }

    updateChainLength() {

        this.chainLength = 0;
        let i = this.numBones;
        while ( i -- ) this.chainLength += this.bones[ i ].length;

    }

    cloneBones() {

        const chain = [];
        for ( let i = 0, n = this.bones.length; i < n; i ++ ) {
            chain.push( this.bones[ i ].clone() );
        }
        return chain;

    }

}

let _sharedDotMaterial = null;

class DotMaterial extends MeshBasicMaterial {

	constructor( options ) {

		super( options );
		this.type = 'WiggleDotMaterial';

		// Indispensable dans Three.js récent pour initialiser clippingPlanes, diffuse, opacity, etc.
		this.uniforms = UniformsUtils.clone( ShaderLib.basic.uniforms );
		if ( options && options.color !== undefined ) this.uniforms.diffuse.value.set( options.color );
		if ( options && options.opacity !== undefined ) this.uniforms.opacity.value = options.opacity;

		this.vertexShader = /* glsl */ `
			#include <common>
			#include <batching_pars_vertex>
			#include <uv_pars_vertex>
			#include <envmap_pars_vertex>
			#include <color_pars_vertex>
			#include <fog_pars_vertex>
			#include <morphtarget_pars_vertex>
			#include <skinning_pars_vertex>
			#include <logdepthbuf_pars_vertex>
			#include <clipping_planes_pars_vertex>
			varying vec2 vvUv;
			void main() {
				#include <uv_vertex>
				#include <color_vertex>
				#include <morphcolor_vertex>
				#include <batching_vertex>
				#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
					#include <beginnormal_vertex>
					#include <morphnormal_vertex>
					#include <skinbase_vertex>
					#include <skinnormal_vertex>
					#include <defaultnormal_vertex>
				#endif
				#include <begin_vertex>
				#include <morphtarget_vertex>
				#include <skinning_vertex>
				#include <project_vertex>
				#include <logdepthbuf_vertex>
				#include <clipping_planes_vertex>
				#include <worldpos_vertex>
				#include <envmap_vertex>
				#include <fog_vertex>

				vvUv = uv;
			}
		`;

		this.fragmentShader = /* glsl */ `
			uniform vec3 diffuse;
			uniform float opacity;
			#ifndef FLAT_SHADED
			varying vec3 vNormal;
			#endif
			#include <common>
			#include <dithering_pars_fragment>
			#include <color_pars_fragment>
			#include <uv_pars_fragment>
			#include <map_pars_fragment>
			#include <alphamap_pars_fragment>
			#include <alphatest_pars_fragment>
			#include <alphahash_pars_fragment>
			#include <aomap_pars_fragment>
			#include <lightmap_pars_fragment>
			#include <envmap_common_pars_fragment>
			#include <envmap_pars_fragment>
			#include <fog_pars_fragment>
			#include <specularmap_pars_fragment>
			#include <logdepthbuf_pars_fragment>
			#include <clipping_planes_pars_fragment>
			varying vec2 vvUv;
			void main() {
				vec4 diffuseColor = vec4( diffuse, opacity );
				#include <clipping_planes_fragment>
				#include <logdepthbuf_fragment>
				#include <map_fragment>
				#include <color_fragment>
				#include <alphamap_fragment>
				#include <alphatest_fragment>
				#include <alphahash_fragment>
				#include <specularmap_fragment>
				ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
				#ifdef USE_LIGHTMAP
					vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
					reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
				#else
					reflectedLight.indirectDiffuse += vec3( 1.0 );
				#endif
				#include <aomap_fragment>
				reflectedLight.indirectDiffuse *= diffuseColor.rgb;
				vec3 outgoingLight = reflectedLight.indirectDiffuse;
				#include <envmap_fragment>
				#include <opaque_fragment>

				float circ = length( vvUv - vec2( 0.5 ) ) * 1.5;
				gl_FragColor.a = smoothstep( 0.5, 0.48, circ );
				gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 1.0 ), smoothstep( 0.35, 0.37, circ ) );
				gl_FragColor.rgb = mix( vec3( 0.0 ), gl_FragColor.rgb, gl_FragColor.a );

				gl_FragColor.a += smoothstep( 0.75, 0.5, circ ) * 0.15;
				gl_FragColor.a = clamp( gl_FragColor.a, 0.0, 1.0 );

				#include <tonemapping_fragment>
				#include <colorspace_fragment>
				#include <fog_fragment>
				#include <premultiplied_alpha_fragment>
				#include <dithering_fragment>
			}
		`;

	}

}

function getSharedDotMaterial() {

	if ( !_sharedDotMaterial ) {
		_sharedDotMaterial = new DotMaterial( {
			color: 0xffffff,
			transparent: true,
			depthTest: false,
			//toneMaped:false,
		} );
	}
	return _sharedDotMaterial;

}

const _quad$1 = new PlaneGeometry();
const _dummy$1 = new Object3D();
const _color$1 = new Color();
const _zUnit$1 = new Vector3( 0, 0, 1 );
const _boneDir = new Vector3();

class BoneHelper extends Object3D {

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
					_dummy$1.quaternion.setFromUnitVectors( _zUnit$1, _boneDir );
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

const _hostBoneUV = new Vector2();
const _relativeUV = new Vector2();

class Structure2D {

    constructor( scene ) {

        this.isStructure2D = true;

        this.fixedBaseMode = true;

        this.chains = [];
        this.meshChains = [];
        this.angleChains = [];
        this.targets = [];
        this.numChains = 0;

        this.scene = scene || null;

        this.isWithMesh = false;

    }

    update() {

        let chain, bone, target;
        let hostChainNumber, hostBone, constraintType;
        let a, angle;

        for ( let i = 0; i < this.numChains; i++ ) {

            chain = this.chains[ i ];
            target = this.targets[ i ] || null;
            hostChainNumber = chain.getConnectedChainNumber();
            constraintType = chain.getBaseboneConstraintType();

            if ( hostChainNumber !== -1 && constraintType !== GLOBAL_ABSOLUTE ) {

                hostBone = this.chains[ hostChainNumber ].bones[ chain.getConnectedBoneNumber() ];

                chain.setBaseLocation( chain.getBoneConnectionPoint() === START ? hostBone.start : hostBone.end );

                hostBone.getDirectionUV( _hostBoneUV );

                if ( constraintType === LOCAL_RELATIVE ) {

                    chain.setBaseboneConstraintUV( _hostBoneUV );

                } else if ( constraintType === LOCAL_ABSOLUTE ) {

                    angle = math.getSignedAngle2D( UP, _hostBoneUV );
                    math.rotate2D( _relativeUV.copy( chain.getBaseboneConstraintUV() ), angle );
                    chain.setBaseboneRelativeConstraintUV( _relativeUV );

                }

            }

            if ( !chain.useEmbeddedTarget ) {
                if ( target ) chain.solveForTarget( target );
            } else {
                chain.solveForEmbeddedTarget();
            }

            // Mise à jour des angles en degrés (angleChains) sans dépendre de meshChains
            if ( this.isWithMesh && this.angleChains[ i ] ) {

                angle = this.angleChains[ i ];

                for ( let j = 0; j < chain.numBones; j++ ) {

                    bone = chain.bones[ j ];
                    a = math.unwrapRad( -Math.atan2( bone.end.x - bone.start.x, bone.end.y - bone.start.y ) );
                    angle[ j ] = a * math.toDeg;

                }

            }

        }

    }

    setFixedBaseMode( value ) {

        this.fixedBaseMode = value;
        let i = this.numChains, host;
        while ( i-- ) {
            host = this.chains[ i ].getConnectedChainNumber();
            if ( host === -1 ) this.chains[ i ].setFixedBaseMode( this.fixedBaseMode );
        }

    }

    clear() {

        this.clearAllBoneMesh();

        let i = this.numChains;
        while ( i-- ) {
            this.remove( i );
        }

        this.chains = [];
        this.meshChains = [];
        this.angleChains = [];
        this.targets = [];

    }

    add( chain, target, meshBone ) {

        this.chains.push( chain );
        this.targets.push( target || null );
        this.numChains++;

        if ( meshBone ) this.addChainMeshs( chain );

    }

    remove( id ) {

        if ( id < 0 || id >= this.numChains ) return;

        this.chains[ id ].clear();
        this.chains.splice( id, 1 );
        if ( this.meshChains[ id ] ) this.meshChains.splice( id, 1 );
        if ( this.angleChains[ id ] ) this.angleChains.splice( id, 1 );
        this.targets.splice( id, 1 );
        this.numChains--;

    }

    getNumChains() {

        return this.numChains;

    }

    getChain( id ) {

        return this.chains[ id ];

    }

    connectChain( Chain, chainNumber, boneNumber, point, target, meshBone ) {

        const c = chainNumber;
        const n = boneNumber;

        point = point || 'end';

        if ( c < 0 || c >= this.numChains ) { Tools.error( 'Chain does not exist!' ); return; }
        if ( n < 0 || n >= this.chains[ c ].numBones ) { Tools.error( 'Bone does not exist!' ); return; }

        const chain = Chain.clone();

        chain.setBoneConnectionPoint( point === 'end' ? END : START );
        chain.setConnectedChainNumber( c );
        chain.setConnectedBoneNumber( n );

        const position = point === 'end' ? this.chains[ c ].bones[ n ].end : this.chains[ c ].bones[ n ].start;

        chain.setBaseLocation( position );
        chain.setFixedBaseMode( true );

        for ( let i = 0; i < chain.numBones; i++ ) {
            chain.bones[ i ].start.add( position );
            chain.bones[ i ].end.add( position );
        }

        this.add( chain, target, meshBone );

    }

    // 3D THREE

    addChainMeshs( chain ) {

        this.isWithMesh = true;

        // Conserve angleChains pour la rétrocompatibilité API
        this.meshChains.push( [] );
        this.angleChains.push( new Array( chain.bones.length ).fill( 0 ) );

        if ( !this._batchRenderer && this.scene ) {
            this._batchRenderer = new BoneHelper( {
                dotSize: 1,//3.2,
                lineWidth: 0.4,//1.4,
                is2D: true,
                taper: false
            } );
            this.scene.add( this._batchRenderer );
        }

        this._rebuildBatch();

    }

    _rebuildBatch() {

        if ( !this._batchRenderer ) return;
        const allBones = [];
        for ( let i = 0; i < this.chains.length; i ++ ) {
            const c = this.chains[ i ];
            for ( let j = 0; j < c.numBones; j ++ ) {
                allBones.push( { bone: c.bones[ j ], color: c.bones[ j ].color } );
            }
        }
        this._batchRenderer.setBones( allBones );

    }

    clearAllBoneMesh() {

        if ( this._batchRenderer ) {
            this._batchRenderer.dispose();
            if ( this._batchRenderer.parent ) this._batchRenderer.parent.remove( this._batchRenderer );
            this._batchRenderer = null;
        }
        this.meshChains = [];
        this.angleChains = [];
        this.isWithMesh = false;

    }

}

class Joint3D {

    constructor() {

        this.isJoint3D = true;

        this.rotor = math.PI;
        this.min = -math.PI;
        this.max = math.PI;

        this.freeHinge = true;

        this.rotationAxisUV = new Vector3();
        this.referenceAxisUV = new Vector3();
        this.type = J_BALL;

    }

    clone() {

        const j = new this.constructor();
        j.type = this.type;
        j.rotor = this.rotor;
        j.max = this.max;
        j.min = this.min;
        j.freeHinge = this.freeHinge;
        j.rotationAxisUV.copy( this.rotationAxisUV );
        j.referenceAxisUV.copy( this.referenceAxisUV );

        return j;

    }

    testAngle() {

        this.freeHinge = (
            math.nearEquals( this.max, math.PI, 0.0001 ) &&
            math.nearEquals( this.min, -math.PI, 0.0001 )
        );

    }

    validateAngle( a ) {

        return a < 0 ? 0 : ( a > 180 ? 180 : a );

    }

    setAsBallJoint( angle ) {

        this.rotor = this.validateAngle( angle ) * math.toRad;
        this.type = J_BALL;

    }

    setHinge( type, rotationAxis, clockwise, anticlockwise, referenceAxis ) {

        this.type = type;
        if ( clockwise < 0 ) clockwise *= -1;
        this.min = -this.validateAngle( clockwise ) * math.toRad;
        this.max = this.validateAngle( anticlockwise ) * math.toRad;

        this.testAngle();

        this.rotationAxisUV.copy( rotationAxis ).normalize();
        this.referenceAxisUV.copy( referenceAxis ).normalize();

    }

    // GET

    getHingeReferenceAxis() {

        return this.referenceAxisUV;

    }

    getHingeRotationAxis() {

        return this.rotationAxisUV;

    }

    // SET

    setBallJointConstraintDegs( angle ) {

        this.rotor = this.validateAngle( angle ) * math.toRad;

    }

    setHingeClockwise( angle ) {

        if ( angle < 0 ) angle *= -1;
        this.min = -this.validateAngle( angle ) * math.toRad;
        this.testAngle();

    }

    setHingeAnticlockwise( angle ) {

        this.max = this.validateAngle( angle ) * math.toRad;
        this.testAngle();

    }

    setHingeRotationAxis( axis ) {

        this.rotationAxisUV.copy( axis ).normalize();

    }

    setHingeReferenceAxis( referenceAxis ) {

        this.referenceAxisUV.copy( referenceAxis ).normalize();

    }

}

class Bone3D {

    constructor( startLocation, endLocation, directionUV, length, color ) {

        this.isBone3D = true;

        this.joint = new Joint3D();
        this.start = new Vector3();
        this.end = new Vector3();
        this.dir = new Vector3();

        this.boneConnectionPoint = END;
        this.length = 0;

        this.color = color || 0xFFFFFF;
        this.name = '';

        this.init( startLocation, endLocation, directionUV, length );
        this.getDirectionUV( this.dir );

    }

    init( startLocation, endLocation, directionUV, length ) {

        if ( startLocation ) this.setStartLocation( startLocation );

        if ( endLocation ) {

            this.setEndLocation( endLocation );
            this.length = this.getLength();

        } else if ( directionUV ) {

            this.setLength( length );
            this.end.copy( directionUV ).normalize().multiplyScalar( this.length ).add( this.start );

        }

    }

    clone() {

        const b = new this.constructor( this.start, this.end );
        b.length = this.length;
        b.dir.copy( this.dir );
        b.boneConnectionPoint = this.boneConnectionPoint;
        b.joint = this.joint.clone();
        b.color = this.color;
        b.name = this.name;
        return b;

    }

    // SET

    setName( name ) {

        this.name = name;

    }

    setColor( c ) {

        this.color = c;

    }

    setBoneConnectionPoint( bcp ) {

        this.boneConnectionPoint = bcp;

    }

    setHingeClockwise( angle ) {

        this.joint.setHingeClockwise( angle );

    }

    setHingeAnticlockwise( angle ) {

        this.joint.setHingeAnticlockwise( angle );

    }

    setBallJointConstraintDegs( angle ) {

        this.joint.setBallJointConstraintDegs( angle );

    }

    setStartLocation( location ) {

        this.start.copy( location );

    }

    setEndLocation( location ) {

        this.end.copy( location );

    }

    setLength( lng ) {

        if ( lng > 0 ) this.length = lng;

    }

    setJoint( joint ) {

        this.joint = joint;

    }

    // GET

    getBoneConnectionPoint() {

        return this.boneConnectionPoint;

    }

    getDirection( target = new Vector3() ) {

        return this.getDirectionUV( target );

    }

    getDirectionUV( target = new Vector3() ) {

        return target.subVectors( this.end, this.start ).normalize();

    }

    getLength() {

        return this.start.distanceTo( this.end );

    }

}

// Vecteurs temporaires partagés pour zéro allocation dans solveIK
const _dir$1 = new Vector3();
const _prevDir = new Vector3();
const _hingeRot = new Vector3();
const _hingeRef = new Vector3();
const _pos = new Vector3();

class Chain3D {

    constructor( color ) {

        this.isChain3D = true;

        this.tmpTarget = new Vector3();
        this.tmpMtx = new Matrix3();

        this.bones = [];
        this.name = '';
        this.color = color || 0xFFFFFF;

        this.solveDistanceThreshold = 1.0;
        this.minIterationChange = 0.01;
        this.maxIteration = 10;//20;
        this.precision = 0.005;//0.001;

        this.chainLength = 0;
        this.numBones = 0;

        this.baseLocation = new Vector3();
        this.fixedBaseMode = true;

        this.baseboneConstraintType = NONE;

        this.baseboneConstraintUV = new Vector3();
        this.baseboneRelativeConstraintUV = new Vector3();
        this.baseboneRelativeReferenceConstraintUV = new Vector3();

        this.lastTargetLocation = new Vector3( MAX_VALUE, MAX_VALUE, MAX_VALUE );
        this.lastBaseLocation = new Vector3( MAX_VALUE, MAX_VALUE, MAX_VALUE );
        this.currentSolveDistance = MAX_VALUE;

        this.connectedChainNumber = -1;
        this.connectedBoneNumber = -1;
        this.boneConnectionPoint = END;

        this.isFullForward = false;

        this.embeddedTarget = new Vector3();
        this.useEmbeddedTarget = false;

        // Buffers pré-alloués pour sauvegarder les solutions sans GC
        this._startingBones = [];
        this._bestBones = [];

    }

    clone() {

        const c = new this.constructor();

        c.solveDistanceThreshold = this.solveDistanceThreshold;
        c.minIterationChange = this.minIterationChange;
        c.maxIteration = this.maxIteration;
        c.precision = this.precision;

        c.bones = this.cloneBones();
        c.baseLocation.copy( this.baseLocation );
        c.lastTargetLocation.copy( this.lastTargetLocation );
        c.lastBaseLocation.copy( this.lastBaseLocation );

        if ( this.baseboneConstraintType !== NONE ) {
            c.baseboneConstraintUV.copy( this.baseboneConstraintUV );
            c.baseboneRelativeConstraintUV.copy( this.baseboneRelativeConstraintUV );
            c.baseboneRelativeReferenceConstraintUV.copy( this.baseboneRelativeReferenceConstraintUV );
        }

        c.fixedBaseMode = this.fixedBaseMode;
        c.chainLength = this.chainLength;
        c.numBones = this.numBones;
        c.currentSolveDistance = this.currentSolveDistance;

        c.boneConnectionPoint = this.boneConnectionPoint;
        c.connectedChainNumber = this.connectedChainNumber;
        c.connectedBoneNumber = this.connectedBoneNumber;
        c.baseboneConstraintType = this.baseboneConstraintType;

        c.color = this.color;

        c.embeddedTarget = this.embeddedTarget.clone();
        c.useEmbeddedTarget = this.useEmbeddedTarget;

        return c;

    }

    clear() {

        let i = this.numBones;
        while ( i -- ) this.removeBone( i );
        this.numBones = 0;
        this._startingBones.length = 0;
        this._bestBones.length = 0;

    }

    addBone( bone ) {

        bone.setColor( this.color );

        this.bones.push( bone );
        this.numBones ++;

        if ( this.numBones === 1 ) {
            this.baseLocation.copy( bone.start );
            bone.getDirectionUV( this.baseboneConstraintUV );
        }

        this.updateChainLength();

    }

    removeBone( id ) {

        if ( id < this.numBones ) {
            this.bones.splice( id, 1 );
            this.numBones --;
            this.updateChainLength();
        }

    }

    addConsecutiveBone( directionUV, length ) {

        if ( this.numBones > 0 ) {
            this.addBone( new Bone3D( this.bones[ this.numBones - 1 ].end, undefined, directionUV, length ) );
        }

    }

    addConsecutiveFreelyRotatingHingedBone( directionUV, length, type, hingeRotationAxis ) {

        this.addConsecutiveHingedBone(
            directionUV,
            length,
            type,
            hingeRotationAxis,
            180,
            180,
            math.genPerpendicularVectorQuick( hingeRotationAxis, _hingeRef )
        );

    }

    addConsecutiveHingedBone( DirectionUV, length, type, HingeRotationAxis, clockwiseDegs, anticlockwiseDegs, hingeReferenceAxis ) {

        if ( this.numBones === 0 ) return;

        _dir$1.copy( DirectionUV ).normalize();
        _hingeRot.copy( HingeRotationAxis ).normalize();

        const bone = new Bone3D( this.bones[ this.numBones - 1 ].end, undefined, _dir$1, length, this.color );

        type = type || 'global';
        bone.joint.setHinge( type === 'global' ? J_GLOBAL : J_LOCAL, _hingeRot, clockwiseDegs, anticlockwiseDegs, hingeReferenceAxis );

        this.addBone( bone );

    }

    addConsecutiveRotorConstrainedBone( boneDirectionUV, length, constraintAngleDegs ) {

        if ( this.numBones === 0 ) return;

        _dir$1.copy( boneDirectionUV ).normalize();
        const bone = new Bone3D( this.bones[ this.numBones - 1 ].end, undefined, _dir$1, length );
        bone.joint.setAsBallJoint( constraintAngleDegs );
        this.addBone( bone );

    }

    getBoneConnectionPoint() { return this.boneConnectionPoint; }
    getConnectedBoneNumber() { return this.connectedBoneNumber; }
    getConnectedChainNumber() { return this.connectedChainNumber; }
    getBaseboneConstraintType() { return this.baseboneConstraintType; }

    getBaseboneConstraintUV() {

        if ( this.baseboneConstraintType !== NONE ) return this.baseboneConstraintUV;

    }

    getBaseLocation() { return this.bones[ 0 ].start; }
    getEffectorLocation() { return this.bones[ this.numBones - 1 ].end; }
    getLastTargetLocation() { return this.lastTargetLocation; }

    getLiveChainLength() {

        let lng = 0;
        let i = this.numBones;
        while ( i -- ) lng += this.bones[ i ].getLength();
        return lng;

    }

    getBaseboneRelativeReferenceConstraintUV() {

        return this.baseboneRelativeReferenceConstraintUV;

    }
    setConnectedBoneNumber( boneNumber ) { this.connectedBoneNumber = boneNumber; }
    setConnectedChainNumber( chainNumber ) { this.connectedChainNumber = chainNumber; }
    setBoneConnectionPoint( point ) { this.boneConnectionPoint = point; }

    setColor( c ) {

        this.color = c;
        let i = this.numBones;
        while ( i -- ) this.bones[ i ].setColor( this.color );

    }

    setBaseboneRelativeConstraintUV( uv ) { this.baseboneRelativeConstraintUV.copy( uv ).normalize(); }
    setBaseboneRelativeReferenceConstraintUV( uv ) { this.baseboneRelativeReferenceConstraintUV.copy( uv ).normalize(); }
    setBaseboneConstraintUV( uv ) { this.baseboneConstraintUV.copy( uv ).normalize(); }

    setRotorBaseboneConstraint( type, constraintAxis, angleDegs ) {

        if ( this.numBones === 0 ) {
            Tools.error( 'Chain must contain a basebone before we can specify the basebone constraint type.' );
            return;
        }
        if ( constraintAxis.lengthSq() === 0 ) {
            Tools.error( 'Constraint axis cannot be zero.' );
            return;
        }

        type = type || 'global';
        this.baseboneConstraintType = type === 'global' ? GLOBAL_ROTOR : LOCAL_ROTOR;
        this.baseboneConstraintUV.copy( constraintAxis ).normalize();
        this.baseboneRelativeConstraintUV.copy( this.baseboneConstraintUV );
        this.bones[ 0 ].joint.setAsBallJoint( angleDegs );

    }

    setHingeBaseboneConstraint( type, hingeRotationAxis, cwDegs, acwDegs, hingeReferenceAxis ) {

        if ( this.numBones === 0 ) {
            Tools.error( 'Chain must contain a basebone before we can specify the basebone constraint type.' );
            return;
        }
        if ( hingeRotationAxis.lengthSq() === 0 ) {
            Tools.error( 'Hinge rotation axis cannot be zero.' );
            return;
        }
        if ( hingeReferenceAxis.lengthSq() === 0 ) {
            Tools.error( 'Hinge reference axis cannot be zero.' );
            return;
        }
        if ( !math.perpendicular( hingeRotationAxis, hingeReferenceAxis ) ) {
            Tools.error( 'The hinge reference axis must be in the plane of the hinge rotation axis, that is, they must be perpendicular.' );
            return;
        }

        type = type || 'global';
        this.baseboneConstraintType = type === 'global' ? GLOBAL_HINGE : LOCAL_HINGE;
        this.baseboneConstraintUV.copy( hingeRotationAxis ).normalize();
        this.bones[ 0 ].joint.setHinge( type === 'global' ? J_GLOBAL : J_LOCAL, hingeRotationAxis, cwDegs, acwDegs, hingeReferenceAxis );

    }

    setFreelyRotatingGlobalHingedBasebone( hingeRotationAxis ) {

        this.setHingeBaseboneConstraint(
            'global',
            hingeRotationAxis,
            180,
            180,
            math.genPerpendicularVectorQuick( hingeRotationAxis, _hingeRef )
        );

    }

    setGlobalHingedBasebone( hingeRotationAxis, cwDegs, acwDegs, hingeReferenceAxis ) {

        this.setHingeBaseboneConstraint( 'global', hingeRotationAxis, cwDegs, acwDegs, hingeReferenceAxis );

    }

    setFreelyRotatingLocalHingedBasebone( hingeRotationAxis ) {

        this.setHingeBaseboneConstraint(
            'local',
            hingeRotationAxis,
            180,
            180,
            math.genPerpendicularVectorQuick( hingeRotationAxis, _hingeRef )
        );

    }

    setLocalHingedBasebone( hingeRotationAxis, cwDegs, acwDegs, hingeReferenceAxis ) {

        this.setHingeBaseboneConstraint( 'local', hingeRotationAxis, cwDegs, acwDegs, hingeReferenceAxis );

    }

    setBaseLocation( baseLocation ) { this.baseLocation.copy( baseLocation ); }

    setFixedBaseMode( value ) {

        if ( !value && this.connectedChainNumber !== -1 ) return;
        if ( this.baseboneConstraintType === GLOBAL_ROTOR && !value ) return;
        this.fixedBaseMode = value;

    }

    setMaxIterationAttempts( maxIterations ) { if ( maxIterations >= 1 ) this.maxIteration = maxIterations; }
    setMinIterationChange( minIterationChange ) { if ( minIterationChange >= 0 ) this.minIterationChange = minIterationChange; }
    setSolveDistanceThreshold( solveDistance ) { if ( solveDistance >= 0 ) this.solveDistanceThreshold = solveDistance; }

    solveForEmbeddedTarget() {

        if ( this.useEmbeddedTarget ) return this.solveForTarget( this.embeddedTarget );

    }

    resetTarget() {

        this.lastBaseLocation.set( MAX_VALUE, MAX_VALUE, MAX_VALUE );
        this.currentSolveDistance = MAX_VALUE;

    }

    _syncBuffer( buffer ) {

        const bones = this.bones;
        const n = this.numBones;
        while ( buffer.length < n ) {
            buffer.push( { start: new Vector3(), end: new Vector3() } );
        }
        for ( let i = 0; i < n; i ++ ) {
            buffer[ i ].start.copy( bones[ i ].start );
            buffer[ i ].end.copy( bones[ i ].end );
        }

    }

    _restoreBuffer( buffer ) {

        const n = this.numBones;
        if ( !buffer || buffer.length < n ) return;

        const bones = this.bones;
        for ( let i = 0; i < n; i ++ ) {
            bones[ i ].start.copy( buffer[ i ].start );
            bones[ i ].end.copy( buffer[ i ].end );
        }

    }

    solveForTarget( t ) {

        const n = this.numBones;
        if ( n === 0 ) return 0;

        this.tmpTarget.set( t.x, t.y, t.z );
        const p = this.precision;

        const isSameBaseLocation = math.approximatelyEquals( this.lastBaseLocation, this.baseLocation, p );

        if ( math.approximatelyEquals( this.lastTargetLocation, this.tmpTarget, p ) && isSameBaseLocation ) {
            return this.currentSolveDistance;
        }

        this._syncBuffer( this._startingBones );

        const startingDistanceSq = isSameBaseLocation
            ? this.bones[ n - 1 ].end.distanceToSquared( this.tmpTarget )
            : MAX_VALUE;

        const thresholdSq = this.solveDistanceThreshold * this.solveDistanceThreshold;
        const minChangeSq = this.minIterationChange * this.minIterationChange;

        let bestSolveDistanceSq = MAX_VALUE;
        let lastPassSolveDistanceSq = MAX_VALUE;
        let solveDistanceSq;
        let i = this.maxIteration;

        while ( i -- ) {

            solveDistanceSq = this.solveIK( this.tmpTarget );

            if ( solveDistanceSq < bestSolveDistanceSq ) {

                bestSolveDistanceSq = solveDistanceSq;
                this._syncBuffer( this._bestBones );

                if ( solveDistanceSq <= thresholdSq ) break;

            } else {

                if ( Math.abs( solveDistanceSq - lastPassSolveDistanceSq ) < minChangeSq ) break;

            }

            lastPassSolveDistanceSq = solveDistanceSq;

        }

        if ( bestSolveDistanceSq < startingDistanceSq ) {
            this.currentSolveDistance = Math.sqrt( bestSolveDistanceSq );
            this._restoreBuffer( this._bestBones );
        } else {
            this.currentSolveDistance = startingDistanceSq === MAX_VALUE ? MAX_VALUE : Math.sqrt( startingDistanceSq );
            this._restoreBuffer( this._startingBones );
        }

        this.lastBaseLocation.copy( this.baseLocation );
        this.lastTargetLocation.copy( this.tmpTarget );

        return this.currentSolveDistance;

    }
    solveIK( target ) {

        const n = this.numBones;
        if ( n === 0 ) return 0;

        const bones = this.bones;
        const lastIdx = n - 1;
        const tmpMtx = this.tmpMtx;
        let bone, boneLength, joint, jointType, nextBone;

        // ---------- Forward pass from end effector to base -----------
        let i = n;

        while ( i -- ) {

            bone = bones[ i ];
            boneLength = bone.length;
            joint = bone.joint;
            jointType = joint.type;

            if ( i !== lastIdx ) {

                nextBone = bones[ i + 1 ];

                nextBone.getDirectionUV( _prevDir ).negate();
                bone.getDirectionUV( _dir$1 ).negate();

                switch ( jointType ) {

                    case J_BALL:
                        math.limitAngle( _dir$1, _prevDir, joint.rotor );
                        break;

                    case J_GLOBAL:
                        _dir$1.projectOnPlane( joint.rotationAxisUV ).normalize();
                        break;

                    case J_LOCAL:
                        if ( i > 0 ) {
                            bones[ i - 1 ].getDirectionUV( _prevDir );
                            math.createRotationMatrix( _prevDir, tmpMtx );
                            _hingeRot.copy( joint.rotationAxisUV ).applyMatrix3( tmpMtx ).normalize();
                        } else {
                            _hingeRot.copy( this.baseboneRelativeConstraintUV );
                        }
                        _dir$1.projectOnPlane( _hingeRot ).normalize();
                        break;

                }

                _pos.copy( bone.end ).addScaledVector( _dir$1, boneLength );
                bone.setStartLocation( _pos );

                if ( i > 0 ) bones[ i - 1 ].setEndLocation( _pos );

            } else {

                bone.setEndLocation( target );
                bone.getDirectionUV( _dir$1 ).negate();

                switch ( jointType ) {

                    case J_BALL:
                        break;

                    case J_GLOBAL:
                        _dir$1.projectOnPlane( joint.rotationAxisUV ).normalize();
                        break;

                    case J_LOCAL:
                        if ( i > 0 ) {
                            bones[ i - 1 ].getDirectionUV( _prevDir );
                            math.createRotationMatrix( _prevDir, tmpMtx );
                            _hingeRot.copy( joint.rotationAxisUV ).applyMatrix3( tmpMtx ).normalize();
                            _dir$1.projectOnPlane( _hingeRot ).normalize();
                        }
                        break;

                }

                _pos.copy( target ).addScaledVector( _dir$1, boneLength );
                bone.setStartLocation( _pos );

                if ( i > 0 ) bones[ i - 1 ].setEndLocation( _pos );

            }

        }

        // ---------- Backward pass from base to end effector -----------
        for ( i = 0; i < n; i ++ ) {

            bone = bones[ i ];
            boneLength = bone.length;
            joint = bone.joint;
            jointType = joint.type;

            if ( i !== 0 ) {

                bone.getDirectionUV( _dir$1 );
                bones[ i - 1 ].getDirectionUV( _prevDir );

                switch ( jointType ) {

                    case J_BALL:
                        math.limitAngle( _dir$1, _prevDir, joint.rotor );
                        break;

                    case J_GLOBAL:
                        _hingeRot.copy( joint.rotationAxisUV );
                        _hingeRef.copy( joint.referenceAxisUV );

                        _dir$1.projectOnPlane( _hingeRot ).normalize();
                        if ( !joint.freeHinge ) math.constrainedUV( _dir$1, _hingeRef, _hingeRot, joint.min, joint.max );
                        break;

                    case J_LOCAL:
                        math.createRotationMatrix( _prevDir, tmpMtx );

                        _hingeRot.copy( joint.rotationAxisUV ).applyMatrix3( tmpMtx ).normalize();
                        _hingeRef.copy( joint.referenceAxisUV ).applyMatrix3( tmpMtx ).normalize();

                        _dir$1.projectOnPlane( _hingeRot ).normalize();
                        if ( !joint.freeHinge ) math.constrainedUV( _dir$1, _hingeRef, _hingeRot, joint.min, joint.max );
                        break;

                }

                _pos.copy( bone.start ).addScaledVector( _dir$1, boneLength );
                bone.setEndLocation( _pos );

                if ( i < lastIdx ) bones[ i + 1 ].setStartLocation( _pos );

            } else {

                if ( this.fixedBaseMode ) {

                    bone.setStartLocation( this.baseLocation );

                } else {

                    bone.getDirectionUV( _dir$1 );
                    _pos.copy( bone.end ).addScaledVector( _dir$1, -boneLength );
                    bone.setStartLocation( _pos );

                }

                bone.getDirectionUV( _dir$1 );

                switch ( this.baseboneConstraintType ) {

                    case NONE:
                        break;

                    case GLOBAL_ROTOR:
                        math.limitAngle( _dir$1, this.baseboneConstraintUV, joint.rotor );
                        break;

                    case LOCAL_ROTOR:
                        math.limitAngle( _dir$1, this.baseboneRelativeConstraintUV, joint.rotor );
                        break;

                    case GLOBAL_HINGE:
                        _hingeRot.copy( joint.rotationAxisUV );
                        _hingeRef.copy( joint.referenceAxisUV );

                        _dir$1.projectOnPlane( _hingeRot ).normalize();
                        if ( !joint.freeHinge ) math.constrainedUV( _dir$1, _hingeRef, _hingeRot, joint.min, joint.max );
                        break;

                    case LOCAL_HINGE:
                        _hingeRot.copy( this.baseboneRelativeConstraintUV );
                        _hingeRef.copy( this.baseboneRelativeReferenceConstraintUV );

                        _dir$1.projectOnPlane( _hingeRot ).normalize();
                        if ( !joint.freeHinge ) math.constrainedUV( _dir$1, _hingeRef, _hingeRot, joint.min, joint.max );
                        break;

                }

                _pos.copy( bone.start ).addScaledVector( _dir$1, boneLength );
                bone.setEndLocation( _pos );

                if ( n > 1 ) bones[ 1 ].setStartLocation( _pos );

            }

        }

        this.lastTargetLocation.copy( target );

        return bones[ lastIdx ].end.distanceToSquared( target );

    }

    updateChainLength() {

        this.chainLength = 0;
        let i = this.numBones;
        while ( i -- ) this.chainLength += this.bones[ i ].length;

    }

    cloneBones() {

        const chain = [];
        for ( let i = 0, n = this.bones.length; i < n; i ++ ) {
            chain.push( this.bones[ i ].clone() );
        }
        return chain;

    }

}

const _dir = new Vector3();
const _uv = new Vector3();
new Vector3();

class Structure3D {

    constructor( scene ) {

        this.isStructure3D = true;

        this.fixedBaseMode = true;

        this.chains = [];
        this.meshChains = [];
        this.targets = [];
        this.numChains = 0;

        this.scene = scene || null;

        this.tmpMtx = new Matrix3();

        this.isWithMesh = false;

    }

    update() {

        let chain, target;
        let hostChainNumber, hostBone, constraintType;

        for ( let i = 0; i < this.numChains; i++ ) {

            chain = this.chains[ i ];
            target = this.targets[ i ];

            hostChainNumber = chain.getConnectedChainNumber();

            if ( hostChainNumber !== -1 ) {

                hostBone = this.chains[ hostChainNumber ].bones[ chain.getConnectedBoneNumber() ];

                chain.setBaseLocation( chain.getBoneConnectionPoint() === START ? hostBone.start : hostBone.end );

                constraintType = chain.getBaseboneConstraintType();

                switch ( constraintType ) {

                    case NONE:
                    case GLOBAL_ROTOR:
                    case GLOBAL_HINGE:
                        break;

                    case LOCAL_ROTOR:
                    case LOCAL_HINGE:

                        hostBone.getDirectionUV( _dir );
                        math.createRotationMatrix( _dir, this.tmpMtx );
                        //this.tmpMtx.createRotationMatrix( _dir );

                        _uv.copy( chain.getBaseboneConstraintUV() ).applyMatrix3( this.tmpMtx ).normalize();
                        chain.setBaseboneRelativeConstraintUV( _uv );

                        if ( constraintType === LOCAL_HINGE ) {
                            _uv.copy( chain.bones.at( 0 ).joint.getHingeReferenceAxis() ).applyMatrix3( this.tmpMtx ).normalize();
                            chain.setBaseboneRelativeReferenceConstraintUV( _uv );
                        }
                        break;

                }

            }

            if ( !chain.useEmbeddedTarget ) {
                if ( target ) chain.solveForTarget( target );
            } else {
                chain.solveForEmbeddedTarget();
            }

        }

    }

    clear() {

        this.clearAllBoneMesh();

        let i = this.numChains;
        while ( i-- ) {
            this.remove( i );
        }

        this.chains = [];
        this.meshChains = [];
        this.targets = [];

    }

    add( chain, target, meshBone ) {

        this.chains.push( chain );
        this.targets.push( target || null );
        this.numChains++;

        if ( meshBone ) this.addChainMeshs( chain );

    }

    remove( id ) {

        if ( id < 0 || id >= this.numChains ) return;

        this.chains[ id ].clear();
        this.chains.splice( id, 1 );
        if ( this.meshChains[ id ] ) this.meshChains.splice( id, 1 );
        this.targets.splice( id, 1 );
        this.numChains--;

    }

    setFixedBaseMode( value ) {

        this.fixedBaseMode = value;
        let i = this.numChains, host;
        while ( i-- ) {
            host = this.chains[ i ].getConnectedChainNumber();
            if ( host === -1 ) this.chains[ i ].setFixedBaseMode( this.fixedBaseMode );
        }

    }

    getNumChains() {

        return this.numChains;

    }

    getChain( id ) {

        return this.chains[ id ];

    }

    connectChain( Chain, chainNumber, boneNumber, point, target, meshBone, color ) {

        const c = chainNumber;
        const n = boneNumber;

        point = point || 'end';

        if ( c < 0 || c >= this.numChains ) { Tools.error( 'Chain does not exist!' ); return; }
        if ( n < 0 || n >= this.chains[ c ].numBones ) { Tools.error( 'Bone does not exist!' ); return; }

        const chain = Chain.clone();
        if ( color !== undefined ) chain.setColor( color );

        chain.setBoneConnectionPoint( point === 'end' ? END : START );
        chain.setConnectedChainNumber( c );
        chain.setConnectedBoneNumber( n );

        const position = point === 'end' ? this.chains[ c ].bones[ n ].end : this.chains[ c ].bones[ n ].start;

        chain.setBaseLocation( position );
        chain.setFixedBaseMode( true );

        for ( let i = 0; i < chain.numBones; i++ ) {
            chain.bones[ i ].start.add( position );
            chain.bones[ i ].end.add( position );
        }

        this.add( chain, target, meshBone );

    }
    // 3D THREE

    addChainMeshs( chain ) {

        this.isWithMesh = true;
        this.meshChains.push( [] );

        if ( !this._batchRenderer && this.scene ) {
            this._batchRenderer = new BoneHelper( {
                dotSize: 1,
                lineWidth: 0.75,
                is2D: false,
                taper: true
            } );
            this.scene.add( this._batchRenderer );
        }

        this._rebuildBatch();

    }

    _rebuildBatch() {

        if ( !this._batchRenderer ) return;
        const allBones = [];
        for ( let i = 0; i < this.chains.length; i ++ ) {
            const c = this.chains[ i ];
            for ( let j = 0; j < c.numBones; j ++ ) {
                allBones.push( { bone: c.bones[ j ], color: c.bones[ j ].color } );
            }
        }
        this._batchRenderer.setBones( allBones );

    }

    clearAllBoneMesh() {

        if ( this._batchRenderer ) {
            this._batchRenderer.dispose();
            if ( this._batchRenderer.parent ) this._batchRenderer.parent.remove( this._batchRenderer );
            this._batchRenderer = null;
        }
        this.meshChains = [];
        this.isWithMesh = false;

    }

}

const _worldTip = new Vector3();
const _restWorldTip = new Vector3();
const _restDir = new Vector3();
const _currentDir = new Vector3();
const _deltaQuat = new Quaternion();
const _parentWorldQuat = new Quaternion();
const _invParentQuat = new Quaternion();
const _identityQuat = new Quaternion();
const _boneWorldPos = new Vector3();

class WiggleBone {

    constructor( bone, options = {} ) {

        this.bone = bone;
        this.enabled = options.enabled ?? true;
        this.additive = Boolean( options.additive );
        this.maxAngle = options.maxAngle ?? Math.PI * 0.45;
        this.gravity = options.gravity ?? 0;



        const cfg = {
            stiffness: options.stiffness ?? 600,
            damping: options.damping ?? 20,
            mass: options.mass ?? 1
        };

        this.springX = new Spring( cfg );
        this.springY = new Spring( cfg );
        this.springZ = new Spring( cfg );

        this.options = {
            enabled: this.enabled,
            additive: this.additive,
            stiffness: cfg.stiffness,
            damping: cfg.damping,
            mass: cfg.mass,
            maxAngle: this.maxAngle,
            gravity: this.gravity
        };

        this.restQuaternion = bone.quaternion.clone();

        // Détermine l'extrémité locale de l'os sans forcer +Y arbitrairement
        const childBone = bone.children.find( ( c ) => c.isBone );
        if ( childBone && childBone.position.lengthSq() > 0.0001 ) {
            this.restTipLocal = childBone.position.clone();
        } else if ( bone.position.lengthSq() > 0.0001 ) {
            this.restTipLocal = bone.position.clone().normalize().multiplyScalar( bone.position.length() * 0.8 );
        } else {
            this.restTipLocal = new Vector3( 0, 0.1, 0 );
        }

        this._initialized = false;
        this.reset();

    }

    reset() {

        if ( !this.additive ) {
            this.bone.quaternion.copy( this.restQuaternion );
        }
        this.bone.updateWorldMatrix( true, false );

        _worldTip.copy( this.restTipLocal );
        this.bone.localToWorld( _worldTip );

        this.springX.reset( _worldTip.x );
        this.springY.reset( _worldTip.y );
        this.springZ.reset( _worldTip.z );
        this._initialized = true;

    }

    setRestPose() {

        this.restQuaternion.copy( this.bone.quaternion );
        this.reset();

    }

    setParams( params = {} ) {

        if ( params.enabled !== undefined ) this.enabled = params.enabled;
        if ( params.additive !== undefined ) this.additive = Boolean( params.additive );
        if ( params.maxAngle !== undefined ) this.maxAngle = params.maxAngle;
        if ( params.gravity !== undefined ) this.gravity = params.gravity;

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

        if ( !this.enabled ) return;

        // En mode non-additif, on repart de la pose de repos ; en mode additif, on garde la pose IK courante
        if ( !this.additive ) {
            this.bone.quaternion.copy( this.restQuaternion );
        }

        this.bone.updateWorldMatrix( true, false );

        // Position cible idéale de la pointe de l'os en espace monde
        _restWorldTip.copy( this.restTipLocal );
        this.bone.localToWorld( _restWorldTip );

        if ( !this._initialized ) {
            this.reset();
            return;
        }

        this.springX.setTarget( _restWorldTip.x );
        this.springY.setTarget( _restWorldTip.y - this.gravity );
        this.springZ.setTarget( _restWorldTip.z );

        _worldTip.set(
            this.springX.step( dt ),
            this.springY.step( dt ),
            this.springZ.step( dt )
        );

        // Calcul des directions depuis le pivot de l'os
        _boneWorldPos.setFromMatrixPosition( this.bone.matrixWorld );
        _currentDir.subVectors( _worldTip, _boneWorldPos );
        _restDir.subVectors( _restWorldTip, _boneWorldPos );
        /*const boneWorldPos = _restDir.setFromMatrixPosition( this.bone.matrixWorld );
        _currentDir.subVectors( _worldTip, boneWorldPos );
        _restDir.copy( _restWorldTip ).sub( boneWorldPos );*/

        if ( _restDir.lengthSq() < 1e-8 || _currentDir.lengthSq() < 1e-8 ) return;

        _restDir.normalize();
        _currentDir.normalize();

        // Rotation monde nécessaire pour aligner _restDir vers _currentDir
        _deltaQuat.setFromUnitVectors( _restDir, _currentDir );

        // Bride l'angle maximum (maxAngle)
        const angle = 2 * Math.acos( Math.min( 1, Math.abs( _deltaQuat.w ) ) );
        if ( angle > this.maxAngle ) {
            const t = this.maxAngle / angle;
            _deltaQuat.slerp( _identityQuat, 1 - t );
        }

        // Conversion de la rotation delta monde dans le repère local de l'os
        if ( this.bone.parent ) {
            this.bone.parent.getWorldQuaternion( _parentWorldQuat );
            _invParentQuat.copy( _parentWorldQuat ).invert();
            _deltaQuat.premultiply( _invParentQuat ).multiply( _parentWorldQuat );
        }

        this.bone.quaternion.premultiply( _deltaQuat ).normalize();
        this.bone.updateMatrixWorld( true );

    }

    dispose() {

        if ( !this.additive ) {
            this.bone.quaternion.copy( this.restQuaternion );
        }
        this.enabled = false;

    }

}

const _rawTarget = new Vector3();

class SpringTarget {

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

class WiggleChain {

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

class WiggleManager {

    constructor( skeleton, chains, targets ) {

        this.skeleton = skeleton;
        this.chains = chains;
        this.targets = targets;

        this.wiggleBones = [];
        this.springTargets = [];
        this.wiggleChains = [];

        this.items = {};

    }

    addWiggleChain( rootBoneOrName, options = {}, name = null ) {

        const rootBone = typeof rootBoneOrName === 'string'
            ? this.skeleton.getBoneByName( rootBoneOrName )
            : rootBoneOrName;

        if ( !rootBone ) return null;

        const key = name || options.name || rootBone.name;
        const resolvedOptions = Array.isArray( options.bones )
            ? { ...options, bones: options.bones.map( ( b ) => typeof b === 'string' ? this.skeleton.getBoneByName( b ) : b ).filter( Boolean ) }
            : { ...options };

        const chain = new WiggleChain( rootBone, resolvedOptions );
        this.wiggleChains.push( chain );
        this.items[ key ] = { type: 'chain', instance: chain, params: chain.options };

        //console.log(key)
        return chain;

        // Si options.bones contient des noms d'os, on les résout en THREE.Bone
        /*if ( Array.isArray( options.bones ) ) {
            options = {
                ...options,
                bones: options.bones
                    .map( ( b ) => typeof b === 'string' ? this.skeleton.getBoneByName( b ) : b )
                    .filter( Boolean )
            };
        }

        const chain = new WiggleChain( rootBone, options );
        this.wiggleChains.push( chain );
        return chain;*/

    }

    addWiggle( boneOrName, options = {}, name = null ) {

        const bone = typeof boneOrName === 'string'
            ? this.skeleton.getBoneByName( boneOrName )
            : boneOrName;

        if ( !bone ) return null;

        const key = name || options.name || bone.name;
        const wb = new WiggleBone( bone, options );
        this.wiggleBones.push( wb );
        this.items[ key ] = { type: 'bone', instance: wb, params: wb.options };
        return wb;

    }

    addSpringTarget( chainIndex, targetSource, options = {} ) {

        const chain = this.chains[ chainIndex ];
        if ( !chain ) return null;

        const springTarget = new SpringTarget( chain, targetSource, options );
        this.targets[ chainIndex ] = springTarget.position;
        this.springTargets.push( springTarget );
        return springTarget;

    }

    addSpringSolver( ikSolver, targetSource = null, options = {}, name = null ) {

        if ( !ikSolver || !ikSolver.chain ) return null;

        const key = name || options.name || `${ikSolver.endBones?.name || 'solver'}_spring`;
        const source = targetSource || ikSolver.target;
        const springTarget = new SpringTarget( ikSolver.chain, source, options );
        ikSolver.target = springTarget.position;
        this.springTargets.push( springTarget );
        this.items[ key ] = { type: 'spring', instance: springTarget, params: springTarget.options };
        return springTarget;

    }

    /*addSpringSolver( ikSolver, targetSource, options = {} ) {
        const springTarget = new SpringTarget( ikSolver.chain, targetSource || ikSolver.target, options );
        ikSolver.target = springTarget.position;
        this.springTargets.push( springTarget );
        return springTarget;
    }*/

    updateTargets( dt ) {

        for ( let i = 0; i < this.springTargets.length; i ++ ) {
            this.springTargets[ i ].update( dt );
        }

    }

    updateBones( dt ) {

        for ( let i = 0; i < this.wiggleBones.length; i ++ ) {
            this.wiggleBones[ i ].update( dt );
        }

        for ( let i = 0; i < this.wiggleChains.length; i ++ ) {
            this.wiggleChains[ i ].update( dt );
        }

    }

    reset() {

        for ( let i = 0; i < this.springTargets.length; i ++ ) {
            this.springTargets[ i ].syncImmediate();
        }

        for ( let i = 0; i < this.wiggleBones.length; i ++ ) {
            this.wiggleBones[ i ].reset();
        }

    }

    setParams( name, params ) {

        const entry = this.items[ name ];
        if ( !entry ) return;
        Object.assign( entry.params, params );
        if ( entry.instance.setParams ) entry.instance.setParams( params );

    }

    exportConfig() {

        const out = {};
        for ( const key in this.items ) {
            out[ key ] = { ...this.items[ key ].params };
        }
        return out; // Prêt pour JSON.stringify( dinoIK.wiggle.exportConfig(), null, 2 )

    }

    importConfig( config ) {

        for ( const key in config ) {
            this.setParams( key, config[ key ] );
        }

    }

    dispose() {

        this.wiggleBones.length = 0;
        this.springTargets.length = 0;

    }

}

class IKSolver {

    constructor( o ) {

        this.isIKSolver = true;
        this.startBones = null;
        this.endBones = null;

        this.scene = o.scene || null;
        this.debug = Boolean( o.debug && this.scene );

        this.target = o.target || null;
        this.goal = o.goal || o.pole || null;
        this.swivelAngle = o.swivelAngle || 0;

        // Contrainte du pole : false | 'bone' (1er os) | 'parent' | 'triangle'
        this.followBone = o.followBone || false;
        this.poleDistance = o.poleDistance || 0.45;
        this._poleLocalOffset = new Vector3();
        this._poleOffsetReady = false;

        this.weight = o.weight !== undefined ? math.clamp( o.weight, 0, 1 ) : 1.0;
        this.damping = o.damping !== undefined ? math.clamp( o.damping, 0, 0.99 ) : 0.0;
        this.autoReset = o.autoReset !== undefined ? Boolean( o.autoReset ) : true;

        this.lockEndRotation = Boolean( o.lockEndRotation );
        this.endRotationOffset = o.endRotationOffset || null;

        this.iteration = o.iteration || 25;
        this.thresholds = {
            position: ( o.thresholds && o.thresholds.position ) || 0.001,
            rotation: ( o.thresholds && o.thresholds.rotation ) || 0.1
        };

        this.solver = new Structure3D( this.scene );
        this.chain = null;

        this.bones = [];
        this.numBones = 0;
        this._restQuats = [];

        this._prevLocalQuats = [];
        this._animLocalQuat = new Quaternion();
        this._ikLocalQuat = new Quaternion();

        this._ikTarget = new Vector3();
        this._p0 = new Vector3();
        this._p1 = new Vector3();
        this._currentDir = new Vector3();
        this._solvedDir = new Vector3();
        this._worldQuat = new Quaternion();
        this._parentQuat = new Quaternion();
        this._deltaQuat = new Quaternion();
        this._targetWorldQuat = new Quaternion();

        this._rootPos = new Vector3();
        this._midPos = new Vector3();
        this._endPos = new Vector3();
        this._polePos = new Vector3();
        this._axis = new Vector3();
        this._projMid = new Vector3();
        this._projPole = new Vector3();
        this._cross = new Vector3();
        this._swivelQuat = new Quaternion();

        this.skeleton = o.skeleton || null;
        this.wiggle = o.useInternalWiggle ? new WiggleManager( this.skeleton ) : null;

        this.initStructure( o );

    }

    _resolveBone( boneOrName ) {

        if ( !boneOrName ) return null;
        if ( typeof boneOrName !== 'string' ) return boneOrName;

        if ( this.skeleton && this.skeleton.getBoneByName ) {
            const b = this.skeleton.getBoneByName( boneOrName );
            if ( b ) return b;
        }
        if ( this.scene ) {
            const obj = this.scene.getObjectByName( boneOrName );
            if ( obj && obj.isBone ) return obj;
        }
        return null;

    }

    initStructure( o ) {

        this.startBones = this._resolveBone( o.start );
        this.endBones = this._resolveBone( o.end );
        this.angles = o.angles || [];

        if ( !this.startBones || !this.endBones ) {
            Tools.error( `IKSolver: start ("${o.start?.name ?? o.start}") and end ("${o.end?.name ?? o.end}") bones are required.` );
            return;
        }

        if ( this.startBones === this.endBones ) {
            Tools.error( `IKSolver: start and end bones are identical ("${this.startBones.name}").` );
            return;
        }

        const ignoreSet = new Set( o.ignore || [] );
        const chainBones = [];
        let current = this.endBones;

        while ( current ) {
            if ( !ignoreSet.has( current ) && !ignoreSet.has( current.name ) ) {
                chainBones.push( current );
            }
            if ( current === this.startBones ) break;
            current = current.parent;
        }

        if ( chainBones[ chainBones.length - 1 ] !== this.startBones ) {
            Tools.error( `IKSolver: end bone ("${this.endBones.name}") is not a descendant of start bone ("${this.startBones.name}").` );
            return;
        }

        this.bones = chainBones.reverse();
        this._restQuats = this.bones.map( ( b ) => b.quaternion.clone() );
        this.createChain();

    }

    createChain() {

        this.numBones = this.bones.length;
        if ( this.numBones < 2 ) return;

        this.startBones.updateWorldMatrix( true, true );

        this._prevLocalQuats = [];
        for ( let i = 0; i < this.numBones; i ++ ) {
            this._prevLocalQuats.push( this.bones[ i ].quaternion.clone() );
        }

        const chain = new Chain3D();
        chain.setFixedBaseMode( true );
        chain.setMaxIterationAttempts( this.iteration );
        chain.setSolveDistanceThreshold( this.thresholds.position );

        const p0 = new Vector3();
        const p1 = new Vector3();

        const hasTurret = this.angles[ 0 ] && this.angles[ 0 ].type === 'turret';
        const firstSeg = hasTurret ? 2 : 1;

        for ( let i = firstSeg; i < this.numBones; i ++ ) {

            const isLast = i === this.numBones - 1;
            const prevConstraint = this.angles[ i - 1 ];
            if ( !isLast && prevConstraint && prevConstraint.type === 'twist' ) continue;

            let nextIdx = i;
            while ( nextIdx < this.numBones - 1 && this.angles[ nextIdx ]?.type === 'twist' ) {
                nextIdx ++;
            }

            this.bones[ i - 1 ].getWorldPosition( p0 );
            this.bones[ nextIdx ].getWorldPosition( p1 );

            const bone3d = new Bone3D( p0, p1 );
            const constraint = this.angles[ i - 1 ];

            if ( constraint && constraint.min === undefined ) {
                if ( typeof constraint === 'number' ) {
                    bone3d.setBallJointConstraintDegs( constraint );
                } else if ( constraint && typeof constraint === 'object' ) {
                    if ( constraint.rotor !== undefined ) {
                        bone3d.setBallJointConstraintDegs( constraint.rotor );
                    } else if ( constraint.axis ) {
                        const type = constraint.type === 'global' ? J_GLOBAL : J_LOCAL;
                        const refAxis = constraint.ref ? constraint.ref : math.genPerpendicularVectorQuick( constraint.axis );
                        bone3d.joint.setHinge( type, constraint.axis, constraint.cw ?? 180, constraint.acw ?? 180, refAxis );
                    }
                }
            }

            chain.addBone( bone3d );

        }

        if ( !this.target ) {
            this.target = new Vector3();
            this.endBones.getWorldPosition( this.target );
        }

        this._syncTarget();
        this.chain = chain;
        this.solver.add( chain, this._ikTarget, this.debug );

    }

    _syncTarget() {

        if ( this.target.isObject3D ) {
            this.target.getWorldPosition( this._p0 );
        } else {
            this._p0.copy( this.target );
        }

        this._ikTarget.set( this._p0.x, this._p0.y, this._p0.z );

    }

    _prepareChainFromPose( activeIndices ) {

        const ikBones = this.chain.bones;
        const count = ikBones.length;

        for ( let i = 0; i < count; i ++ ) {
            this.bones[ activeIndices[ i ] ].getWorldPosition( this._p0 );
            this.bones[ activeIndices[ i + 1 ] ].getWorldPosition( this._p1 );

            const ikBone = ikBones[ i ];
            ikBone.start.set( this._p0.x, this._p0.y, this._p0.z );
            ikBone.end.set( this._p1.x, this._p1.y, this._p1.z );
        }

        if ( this.goal && count >= 2 ) {

            if ( this.goal.isObject3D ) {
                this.goal.getWorldPosition( this._polePos );
            } else {
                this._polePos.copy( this.goal );
            }

            for ( let i = 1; i < count; i ++ ) {
                const prev = ikBones[ i - 1 ];
                const curr = ikBones[ i ];

                this._midPos.set( curr.start.x, curr.start.y, curr.start.z );
                this._projPole.subVectors( this._polePos, this._midPos );

                if ( this._projPole.lengthSq() > 1e-8 ) {
                    this._projPole.normalize().multiplyScalar( 0.02 );
                    this._midPos.add( this._projPole );

                    this._rootPos.set( prev.start.x, prev.start.y, prev.start.z );
                    this._midPos.sub( this._rootPos ).normalize().multiplyScalar( prev.length ).add( this._rootPos );

                    prev.end.set( this._midPos.x, this._midPos.y, this._midPos.z );
                    curr.start.copy( prev.end );
                }
            }

        }

        this.chain.resetTarget();

    }

    _applySwivel() {

        const ikBones = this.chain.bones;
        const len = ikBones.length;
        if ( len < 2 ) return;
        if ( !this.goal && this.swivelAngle === 0 ) return;

        const root = ikBones[ 0 ].start;
        const end = ikBones[ len - 1 ].end;

        this._rootPos.set( root.x, root.y, root.z );
        this._endPos.set( end.x, end.y, end.z );
        this._axis.subVectors( this._endPos, this._rootPos );

        const axisLenSq = this._axis.lengthSq();
        if ( axisLenSq < 1e-8 ) return;
        this._axis.divideScalar( Math.sqrt( axisLenSq ) );

        const midIndex = Math.floor( len * 0.5 );
        const mid = ikBones[ midIndex ].start;
        this._midPos.set( mid.x, mid.y, mid.z );

        this._projMid.subVectors( this._midPos, this._rootPos );
        this._projMid.addScaledVector( this._axis, -this._projMid.dot( this._axis ) );
        if ( this._projMid.lengthSq() < 1e-8 ) return;
        this._projMid.normalize();

        let angle = this.swivelAngle * math.toRad;

        if ( this.goal ) {

            if ( this.goal.isObject3D ) {
                this.goal.getWorldPosition( this._polePos );
            } else {
                this._polePos.copy( this.goal );
            }

            this._projPole.subVectors( this._polePos, this._rootPos );
            this._projPole.addScaledVector( this._axis, -this._projPole.dot( this._axis ) );

            if ( this._projPole.lengthSq() > 1e-8 ) {
                this._projPole.normalize();
                const dot = math.clamp( this._projMid.dot( this._projPole ), -1, 1 );
                const sign = this._cross.crossVectors( this._projMid, this._projPole ).dot( this._axis ) >= 0 ? 1 : -1;
                angle += Math.acos( dot ) * sign;
            }

        }

        if ( Math.abs( angle ) < 1e-6 ) return;

        this._swivelQuat.setFromAxisAngle( this._axis, angle );

        for ( let i = 1; i < len; i ++ ) {
            const pt = ikBones[ i ].start;
            this._midPos.set( pt.x, pt.y, pt.z ).sub( this._rootPos ).applyQuaternion( this._swivelQuat ).add( this._rootPos );
            pt.set( this._midPos.x, this._midPos.y, this._midPos.z );
            ikBones[ i - 1 ].end.copy( pt );
        }

    }

    _blendAndDamp( bone, index, targetLocalQuat ) {

        if ( this.weight < 1.0 ) {
            this._ikLocalQuat.copy( this._animLocalQuat ).slerp( targetLocalQuat, this.weight );
        } else {
            this._ikLocalQuat.copy( targetLocalQuat );
        }

        if ( this.damping > 0.0 ) {
            const prev = this._prevLocalQuats[ index ];
            prev.slerp( this._ikLocalQuat, 1.0 - this.damping );
            bone.quaternion.copy( prev );
        } else {
            bone.quaternion.copy( this._ikLocalQuat );
            this._prevLocalQuats[ index ].copy( this._ikLocalQuat );
        }

    }

    syncPoleOffset() {

        if ( !this.goal || this.bones.length < 2 ) return;

        const refBone = this.followBone === 'parent'
            ? ( this.startBones.parent || this.startBones )
            : this.startBones;

        refBone.updateWorldMatrix( true, false );

        if ( this.goal.isObject3D ) {
            this.goal.getWorldPosition( this._polePos );
        } else {
            this._polePos.copy( this.goal );
        }

        this._poleLocalOffset.copy( this._polePos );
        refBone.worldToLocal( this._poleLocalOffset );
        this._poleOffsetReady = true;

    }

    _updatePoleFromBone() {

        if ( !this.followBone || !this.goal || this.bones.length < 2 ) return;

        if ( this.followBone === 'triangle' && this.bones.length >= 3 ) {

            const midIndex = Math.floor( ( this.bones.length - 1 ) * 0.5 );
            this.startBones.getWorldPosition( this._rootPos );
            this.bones[ midIndex ].getWorldPosition( this._midPos );
            this.endBones.getWorldPosition( this._endPos );

            this._projMid.subVectors( this._midPos, this._rootPos );
            this._axis.subVectors( this._endPos, this._rootPos );

            if ( this._axis.lengthSq() > 1e-8 ) {
                this._axis.normalize();
                this._projPole.copy( this._projMid ).addScaledVector( this._axis, -this._projMid.dot( this._axis ) );

                if ( this._projPole.lengthSq() > 1e-6 ) {
                    this._projPole.normalize().multiplyScalar( this.poleDistance ).add( this._midPos );
                    if ( this.goal.isObject3D ) {
                        this.goal.position.copy( this._projPole );
                        this.goal.updateMatrixWorld( true );
                    } else {
                        this.goal.copy( this._projPole );
                    }
                    return;
                }
            }

        }

        const refBone = this.followBone === 'parent'
            ? ( this.startBones.parent || this.startBones )
            : this.startBones;

        refBone.updateWorldMatrix( true, false );

        if ( !this._poleOffsetReady ) {
            this.syncPoleOffset();
        }

        this._polePos.copy( this._poleLocalOffset );
        refBone.localToWorld( this._polePos );

        if ( this.goal.isObject3D ) {
            this.goal.position.copy( this._polePos );
            this.goal.updateMatrixWorld( true );
        } else {
            this.goal.copy( this._polePos );
        }

    }

    _constrainSingleAxis( targetLocalQuat, restQuat, axis, minRad, maxRad ) {

        this._deltaQuat.copy( restQuat ).invert().multiply( targetLocalQuat );

        const dot = this._deltaQuat.x * axis.x + this._deltaQuat.y * axis.y + this._deltaQuat.z * axis.z;
        const sx = axis.x * dot;
        const sy = axis.y * dot;
        const sz = axis.z * dot;

        const twistW = this._deltaQuat.w;
        const lenSq = sx * sx + sy * sy + sz * sz + twistW * twistW;
        if ( lenSq < 1e-16 ) {
            targetLocalQuat.copy( restQuat );
            return;
        }

        let angle = 2 * Math.acos( math.clamp( twistW / Math.sqrt( lenSq ), -1, 1 ) );
        if ( angle > Math.PI ) angle -= Math.PI * 2;
        if ( dot < 0 ) angle = -angle;

        angle = math.clamp( angle, minRad, maxRad );
        this._deltaQuat.setFromAxisAngle( axis, angle );
        targetLocalQuat.copy( restQuat ).multiply( this._deltaQuat );

    }

    update( dt = 0.016 ) {

        const safeDt = Math.min( dt, 0.033 );

        if ( this.numBones < 2 || !this.chain ) return;

        if ( this.weight <= 0 ) {
            for ( let i = 0; i < this.numBones; i ++ ) {
                this._prevLocalQuats[ i ].copy( this.bones[ i ].quaternion );
            }
            return;
        }

        if ( this.autoReset && this._restQuats.length === this.numBones ) {
            for ( let i = 0; i < this.numBones; i ++ ) {
                this.bones[ i ].quaternion.copy( this._restQuats[ i ] );
            }
        }

        // 1. Mise à jour des cibles élastiques
        if ( this.wiggle ) {
            this.wiggle.updateTargets( safeDt );
        }

        this.startBones.updateWorldMatrix( true, true );
        this._updatePoleFromBone();

        // 2. Tourelle en tête de chaîne (ex: base robotique A1)
        const rootConstraint = this.angles[ 0 ];
        let startIndex = 0;

        if ( rootConstraint && rootConstraint.type === 'turret' && rootConstraint.axis ) {

            const rootBone = this.bones[ 0 ];
            const restQ = this._restQuats[ 0 ];
            this._animLocalQuat.copy( rootBone.quaternion );

            rootBone.quaternion.copy( restQ );
            rootBone.updateMatrixWorld( true );

            if ( this.target.isObject3D ) {
                this.target.getWorldPosition( this._p1 );
            } else {
                this._p1.copy( this.target );
            }
            rootBone.worldToLocal( this._p1 );

            const ax = rootConstraint.axis;

            if ( rootConstraint.ref ) {
                this._currentDir.copy( rootConstraint.ref );
            } else {
                this._currentDir.set( Math.abs( ax.x ) < 0.9 ? 1 : 0, 0, Math.abs( ax.x ) >= 0.9 ? 1 : 0 );
            }
            this._currentDir.addScaledVector( ax, -this._currentDir.dot( ax ) ).normalize();

            this._solvedDir.copy( this._p1 ).addScaledVector( ax, -this._p1.dot( ax ) );

            if ( this._solvedDir.lengthSq() > 1e-10 ) {
                this._solvedDir.normalize();

                const dot = math.clamp( this._currentDir.dot( this._solvedDir ), -1, 1 );
                const sign = this._cross.crossVectors( this._currentDir, this._solvedDir ).dot( ax ) >= 0 ? 1 : -1;
                let angle = Math.acos( dot ) * sign;

                const minRad = ( rootConstraint.min ?? -180 ) * math.toRad;
                const maxRad = ( rootConstraint.max ?? 180 ) * math.toRad;
                angle = math.clamp( angle, minRad, maxRad );

                this._deltaQuat.setFromAxisAngle( ax, angle );
                this._ikLocalQuat.copy( restQ ).multiply( this._deltaQuat );
                this._blendAndDamp( rootBone, 0, this._ikLocalQuat );
                rootBone.updateMatrixWorld( true );
            }

            startIndex = 1;

        }

        // Liste des articulations de flexion actives (en sautant les pivots axiaux 'twist' comme A4)
        const activeIndices = [];
        for ( let idx = startIndex; idx < this.numBones; idx ++ ) {
            const isLast = idx === this.numBones - 1;
            if ( isLast || this.angles[ idx ]?.type !== 'twist' ) {
                activeIndices.push( idx );
            }
        }

        this._prepareChainFromPose( activeIndices );

        this.bones[ activeIndices[ 0 ] ].getWorldPosition( this._p0 );
        this.chain.setBaseLocation( this._ikTarget.set( this._p0.x, this._p0.y, this._p0.z ) );

        this._syncTarget();
        this.solver.update();
        this._applySwivel();

        const ikBones = this.chain.bones;
        const count = ikBones.length;

        for ( let i = 0; i < count; i ++ ) {

            const boneIndex = activeIndices[ i ];
            const nextIndex = activeIndices[ i + 1 ];
            const bone = this.bones[ boneIndex ];
            const child = this.bones[ nextIndex ];
            const ikBone = ikBones[ i ];
            const restQ = this._restQuats[ boneIndex ];
            const constraint = this.angles[ boneIndex ];

            this._animLocalQuat.copy( bone.quaternion );

            bone.updateWorldMatrix( true, false );
            child.updateWorldMatrix( true, false );

            bone.getWorldPosition( this._p0 );
            child.getWorldPosition( this._p1 );

            this._currentDir.subVectors( this._p1, this._p0 );
            this._solvedDir.set(
                ikBone.end.x - ikBone.start.x,
                ikBone.end.y - ikBone.start.y,
                ikBone.end.z - ikBone.start.z
            );

            if ( this._currentDir.lengthSq() < 1e-12 || this._solvedDir.lengthSq() < 1e-12 ) continue;

            this._currentDir.normalize();
            this._solvedDir.normalize();

            this._deltaQuat.setFromUnitVectors( this._currentDir, this._solvedDir );

            bone.getWorldQuaternion( this._worldQuat );
            this._worldQuat.premultiply( this._deltaQuat );

            if ( bone.parent ) {
                bone.parent.getWorldQuaternion( this._parentQuat ).invert();
                this._worldQuat.premultiply( this._parentQuat );
            }

            if ( constraint && constraint.axis && constraint.min !== undefined && constraint.max !== undefined ) {
                this._constrainSingleAxis( this._worldQuat, restQ, constraint.axis, constraint.min * math.toRad, constraint.max * math.toRad );
            }

            this._blendAndDamp( bone, boneIndex, this._worldQuat );
            bone.updateMatrixWorld( true );

        }

        // 3. Orientation de l'effecteur et poignet sphérique (ex: A4 twist + A5 hinge + A6 roll)
        if ( this.lockEndRotation && this.target && this.target.isObject3D ) {

            this.target.getWorldQuaternion( this._targetWorldQuat );
            if ( this.endRotationOffset ) {
                this._targetWorldQuat.multiply( this.endRotationOffset );
            }

            this._solvedDir.set( 1, 0, 0 ).applyQuaternion( this._targetWorldQuat );

            const endIndex = this.numBones - 1;
            const wristIdx = this.numBones - 2;
            const twistIdx = this.numBones - 3;
            const twistConstraint = twistIdx >= 0 ? this.angles[ twistIdx ] : null;

            if ( twistConstraint && twistConstraint.type === 'twist' && twistConstraint.axis ) {

                const twistBone = this.bones[ twistIdx ];
                const wristBone = this.bones[ wristIdx ];
                const twistRestQ = this._restQuats[ twistIdx ];

                this._animLocalQuat.copy( twistBone.quaternion );
                twistBone.quaternion.copy( twistRestQ );
                twistBone.updateMatrixWorld( true );

                this._p0.copy( this._solvedDir );
                twistBone.getWorldQuaternion( this._parentQuat ).invert();
                this._p0.applyQuaternion( this._parentQuat );

                const ax = twistConstraint.axis;
                this._p0.addScaledVector( ax, -this._p0.dot( ax ) );

                if ( this._p0.lengthSq() > 1e-6 ) {
                    this._p0.normalize();
                    let rollA4 = Math.atan2( this._p0.y, this._p0.z );
                    const minA4 = ( twistConstraint.min ?? -185 ) * math.toRad;
                    const maxA4 = ( twistConstraint.max ?? 185 ) * math.toRad;
                    rollA4 = math.clamp( rollA4, minA4, maxA4 );

                    this._deltaQuat.setFromAxisAngle( ax, rollA4 );
                    this._ikLocalQuat.copy( twistRestQ ).multiply( this._deltaQuat );
                    this._blendAndDamp( twistBone, twistIdx, this._ikLocalQuat );
                    twistBone.updateMatrixWorld( true );

                    const wristRestQ = this._restQuats[ wristIdx ];
                    const wristConstraint = this.angles[ wristIdx ];

                    if ( wristConstraint && wristConstraint.axis ) {
                        this._animLocalQuat.copy( wristBone.quaternion );
                        wristBone.quaternion.copy( wristRestQ );
                        wristBone.updateMatrixWorld( true );

                        this._p1.copy( this._solvedDir );
                        wristBone.getWorldQuaternion( this._parentQuat ).invert();
                        this._p1.applyQuaternion( this._parentQuat );

                        let pitchA5 = Math.atan2( -this._p1.z, this._p1.x );
                        const minA5 = ( wristConstraint.min ?? -120 ) * math.toRad;
                        const maxA5 = ( wristConstraint.max ?? 120 ) * math.toRad;
                        pitchA5 = math.clamp( pitchA5, minA5, maxA5 );

                        this._deltaQuat.setFromAxisAngle( wristConstraint.axis, pitchA5 );
                        this._ikLocalQuat.copy( wristRestQ ).multiply( this._deltaQuat );
                        this._blendAndDamp( wristBone, wristIdx, this._ikLocalQuat );
                        wristBone.updateMatrixWorld( true );
                    }
                }

            }

            const endBone = this.endBones;
            const endConstraint = this.angles[ endIndex ];

            this._animLocalQuat.copy( endBone.quaternion );
            if ( endBone.parent ) {
                endBone.parent.updateWorldMatrix( true, false );
                endBone.parent.getWorldQuaternion( this._parentQuat ).invert();
                this._targetWorldQuat.premultiply( this._parentQuat );
            }
            if ( endConstraint && endConstraint.axis && endConstraint.min !== undefined && endConstraint.max !== undefined ) {
                this._constrainSingleAxis( this._targetWorldQuat, this._restQuats[ endIndex ], endConstraint.axis, endConstraint.min * math.toRad, endConstraint.max * math.toRad );
            }

            this._blendAndDamp( endBone, endIndex, this._targetWorldQuat );
            endBone.updateMatrixWorld( true );

        }

        // 4. Physique secondaire sur les os Wiggle
        if ( this.wiggle ) {
            this.wiggle.updateBones( safeDt );
        }

    }

    dispose() {

        this.solver.clear();
        this.bones = [];
        this._restQuats = [];
        this._prevLocalQuats = [];
        this.chain = null;

    }

    _ensureWiggle() {

        if ( !this.wiggle ) this.wiggle = new WiggleManager( this.skeleton );
        return this.wiggle;

    }

    addWiggle( boneOrName, options ) {

        return this._ensureWiggle().addWiggle( boneOrName, options );

    }

    addSpringTarget( chainIndex, targetSource, options ) {

        return this._ensureWiggle().addSpringTarget( chainIndex, targetSource, options );

    }

    addWiggleChain( rootBoneOrName, options ) {

        return this._ensureWiggle().addWiggleChain( rootBoneOrName, options );

    }

}

class HISolver {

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

class BipedIK {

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

class CreatureIK {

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
		this.setWeight(this._weight);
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

class FootPlacement {

	constructor( o ) {

		const rig = o.creature || o.biped || null;
		this.biped = rig;

		this.leftLeg = o.leftLeg || ( rig && rig.solvers && ( rig.solvers.leftLeg || rig.solvers.leftFoot ) ) || null;
		this.rightLeg = o.rightLeg || ( rig && rig.solvers && ( rig.solvers.rightLeg || rig.solvers.rightFoot ) ) || null;
		this.hips = o.hips || this._findHips( rig && ( rig.model || rig.root ) );

		this._leftToe = this._findToeBone( this.leftLeg && this.leftLeg.endBones );
		this._rightToe = this._findToeBone( this.rightLeg && this.rightLeg.endBones );

		this.footOffset = o.footOffset !== undefined ? o.footOffset : 0.08;
		this.toeForwardOffset = o.toeForwardOffset !== undefined ? o.toeForwardOffset : 0.12;
		this.forwardAxis = o.forwardAxis ? o.forwardAxis.clone().normalize() : new Vector3( 0, 0, 1 );
		this.debug = o.debug ?? true;
		this.scene = o.scene || ( rig && rig.scene ) || null;

		this._leftNormal = new Vector3( 0, 1, 0 );
		this._rightNormal = new Vector3( 0, 1, 0 );
		this._fwdWorld = new Vector3();
		this._soleQuat = new Quaternion();

		if ( this.debug && this.scene ) {
			this._leftDebug = this._createDebugVisual( 0x00ffff );
			this._rightDebug = this._createDebugVisual( 0xff2244 );
		}

		this.colliders = o.colliders || [];
		this.enabled = o.enabled !== undefined ? o.enabled : true;

		//this.footOffset = o.footOffset !== undefined ? o.footOffset : 0.08;
		this.rayHeight = o.rayHeight || 0.6;
		this.rayDistance = o.rayDistance || 1.5;
		this.maxStepHeight = o.maxStepHeight || 0.5;
		this.alignToNormal = o.alignToNormal !== undefined ? o.alignToNormal : true;

		this.footSmooth = o.footSmooth || 0.25;
		this.hipsSmooth = o.hipsSmooth || 0.2;

		// Temporaires pré-alloués
		this._raycaster = new Raycaster();
		this._raycaster.firstHitOnly = true;
		this._downDir = new Vector3( 0, -1, 0 );
		this._upDir = new Vector3( 0, 1, 0 );
		this._hits = [];
		

		this._leftPos = new Vector3();
		this._rightPos = new Vector3();
		this._leftQuat = new Quaternion();
		this._rightQuat = new Quaternion();

		this._rayOrigin = new Vector3();
		this._hitNormal = new Vector3();
		this._normalMatrix = new Matrix3();
		this._alignQuat = new Quaternion();
		this._animFootPos = new Vector3();
		this._animFootQuat = new Quaternion();

		this._hipsOffset = 0;
		this._appliedHipsOffset = 0;
		this._initialized = false;

		// Réutilise directement les targets existants des solvers (compatible IKGizmo)
		if ( this.leftLeg ) {
			if ( !this.leftLeg.target || !this.leftLeg.target.isObject3D ) {
				this.leftLeg.target = new Group();
			}
			this.leftLeg.lockEndRotation = this.alignToNormal;
		}
		if ( this.rightLeg ) {
			if ( !this.rightLeg.target || !this.rightLeg.target.isObject3D ) {
				this.rightLeg.target = new Group();
			}
			this.rightLeg.lockEndRotation = this.alignToNormal;
		}

	}

	_findToeBone( footBone ) {

		if ( !footBone ) return null;
		return footBone.children.find( ( c ) => c.isBone ) || null;

	}

	_findHips( root ) {

		if ( !root ) return null;
		let hips = null;
		root.traverse( ( obj ) => {
			if ( !hips && obj.isBone && /hips|pelvis/i.test( obj.name ) ) {
				hips = obj;
			}
		} );
		return hips;

	}

	_solveFoot( legSolver, smoothPos, smoothQuat, smoothNormal, debugObj ) {

		if ( !legSolver || !legSolver.endBones ) return 0;

		const footBone = legSolver.endBones;
		footBone.updateWorldMatrix( true, false );
		footBone.getWorldPosition( this._animFootPos );
		footBone.getWorldQuaternion( this._animFootQuat );

		if ( !this._initialized ) {
			smoothPos.copy( this._animFootPos );
			smoothQuat.copy( this._animFootQuat );
			smoothNormal.set( 0, 1, 0 );
		}

		// Direction avant horizontale du pied : vecteur cheville -> orteil (infaillible sur tous les rigs !)
		const toeBone = legSolver === this.leftLeg ? this._leftToe : this._rightToe;

		if ( toeBone ) {
			toeBone.updateWorldMatrix( true, false );
			toeBone.getWorldPosition( this._fwdWorld ).sub( this._animFootPos );
		} else {
			const refObj = this.hips || ( this.biped && this.biped.root );
			if ( refObj ) {
				refObj.getWorldQuaternion( this._soleQuat );
				this._fwdWorld.copy( this.forwardAxis ).applyQuaternion( this._soleQuat );
			} else {
				this._fwdWorld.copy( this.forwardAxis ).applyQuaternion( this._animFootQuat );
			}
		}

		this._fwdWorld.y = 0;
		if ( this._fwdWorld.lengthSq() > 1e-6 ) this._fwdWorld.normalize();
		else this._fwdWorld.set( 0, 0, 1 );

		// Raycast décalé de toeForwardOffset vers l'avant du pied
		const probeX = this._animFootPos.x + this._fwdWorld.x * this.toeForwardOffset;
		const probeZ = this._animFootPos.z + this._fwdWorld.z * this.toeForwardOffset;

		this._rayOrigin.set( probeX, this._animFootPos.y + this.rayHeight, probeZ );
		this._raycaster.set( this._rayOrigin, this._downDir );
		this._raycaster.far = this.rayHeight + this.rayDistance;

		this._hits.length = 0;
		this._raycaster.intersectObjects( this.colliders, true, this._hits );
		let targetY = this._initialized ? smoothPos.y : this._animFootPos.y;
		let deltaY = 0;
		this._hitNormal.set( 0, 1, 0 );

		if ( this._hits.length > 0 ) {

			const hit = this._hits[ 0 ];
			const groundY = hit.point.y + this.footOffset;
			const diff = groundY - this._animFootPos.y;

			if ( Math.abs( diff ) <= this.maxStepHeight ) {
				targetY = groundY;
				deltaY = diff;

				if ( this.alignToNormal && hit.face ) {
					this._normalMatrix.getNormalMatrix( hit.object.matrixWorld );
					this._hitNormal.copy( hit.face.normal ).applyMatrix3( this._normalMatrix ).normalize();
				}
			}

		}

		smoothNormal.lerp( this._hitNormal, this.footSmooth ).normalize();
		this._alignQuat.setFromUnitVectors( this._upDir, smoothNormal );
		this._animFootQuat.premultiply( this._alignQuat );

		this._animFootPos.y = targetY;
		smoothPos.lerp( this._animFootPos, this.footSmooth );
		smoothQuat.slerp( this._animFootQuat, this.footSmooth );

		// Mise à jour du carré et de la croix sous l'avant-pied
		if ( debugObj ) {
			debugObj.visible = this.enabled && this.debug;
			debugObj.position.copy( smoothPos ).addScaledVector( this._fwdWorld, this.toeForwardOffset );
			debugObj.position.y -= this.footOffset;

			const yaw = Math.atan2( this._fwdWorld.x, this._fwdWorld.z );
			this._soleQuat.setFromAxisAngle( this._upDir, yaw );
			debugObj.quaternion.copy( this._alignQuat ).multiply( this._soleQuat );
		}

		return deltaY;

	}

	update() {

		if ( !this.enabled || this.colliders.length === 0 ) return;

		// 1. Annule proprement l'offset appliqué à la frame précédente (évite toute accumulation)
		/*if ( this.hips && this._appliedHipsOffset !== 0 ) {
			this.hips.position.y -= this._appliedHipsOffset;
			this._appliedHipsOffset = 0;
			this.hips.updateMatrixWorld( true );
		}*/

		if ( this.hips ) {
			if ( this._appliedHipsOffset !== 0 ) {
				this.hips.position.y -= this._appliedHipsOffset;
				this._appliedHipsOffset = 0;
			}
			this.hips.updateWorldMatrix( true, true );
		}

		// 2. Calcule la hauteur de sol sous chaque pied
		const leftDeltaY = this._solveFoot( this.leftLeg, this._leftPos, this._leftQuat, this._leftNormal, this._leftDebug );
		const rightDeltaY = this._solveFoot( this.rightLeg, this._rightPos, this._rightQuat, this._rightNormal, this._rightDebug );

		this._initialized = true;

		// 3. Abaisse le bassin selon le pied le plus bas sans jamais cumuler d'une frame à l'autre
		const lowestOffset = Math.min( 0, leftDeltaY, rightDeltaY );
		this._hipsOffset = math.lerp( this._hipsOffset, lowestOffset, this.hipsSmooth );

		/*if ( this.hips && Math.abs( this._hipsOffset ) > 1e-5 ) {
			this.hips.position.y += this._hipsOffset;
			this._appliedHipsOffset = this._hipsOffset;
			this.hips.updateMatrixWorld( true );
		}*/

		if ( this.hips && Math.abs( this._hipsOffset ) > 1e-5 ) {
			const parentScaleY = this.hips.parent ? this.hips.parent.matrixWorld.elements[ 5 ] : 1;
			const localOffset = parentScaleY > 1e-6 ? this._hipsOffset / parentScaleY : this._hipsOffset;
			this.hips.position.y += localOffset;
			this._appliedHipsOffset = localOffset;
			this.hips.updateMatrixWorld( true );
		}

		

		// 4. Met à jour directement les cibles des solvers (et leurs gizmos associés)
		if ( this.leftLeg && this.leftLeg.target ) {
			this.leftLeg.target.position.copy( this._leftPos );
			this.leftLeg.target.quaternion.copy( this._leftQuat );
			this.leftLeg.target.updateMatrixWorld( true );
		}

		if ( this.rightLeg && this.rightLeg.target ) {
			this.rightLeg.target.position.copy( this._rightPos );
			this.rightLeg.target.quaternion.copy( this._rightQuat );
			this.rightLeg.target.updateMatrixWorld( true );
		}

	}

	_createDebugVisual( color = 0xff2244, size = 0.24 ) {

		const group = new Group();

		const plane = new PlaneGeometry( size, size );
		plane.rotateX( -Math.PI * 0.5 );
		const square = new LineSegments(
			new EdgesGeometry( plane ),
			new LineBasicMaterial( { color, depthTest: false, transparent: true, opacity: 0.9 } )
		);
		plane.dispose();

		const c = size * 0.22;
		const crossGeo = new BufferGeometry();
		crossGeo.setAttribute( 'position', new Float32BufferAttribute( [
			-c, 0, -c,  c, 0,  c,
			-c, 0,  c,  c, 0, -c
		], 3 ) );
		const cross = new LineSegments(
			crossGeo,
			new LineBasicMaterial( { color: 0xffaa00, depthTest: false } )
		);

		square.renderOrder = 999;
		cross.renderOrder = 999;
		group.add( square, cross );
		this.scene.add( group );
		return group;

	}

	dispose() {

		this.reset();

		const cleanHelper = ( group ) => {
			if ( !group ) return;
			group.traverse( ( child ) => {
				if ( child.geometry ) child.geometry.dispose();
				if ( child.material ) child.material.dispose();
			} );
			if ( group.parent ) group.parent.remove( group );
		};

		cleanHelper( this._leftDebug );
		cleanHelper( this._rightDebug );
		this._leftDebug = null;
		this._rightDebug = null;

		this.colliders = [];
		this.leftLeg = null;
		this.rightLeg = null;
		this.hips = null;

	}

	reset() {

		if ( this.hips && this._appliedHipsOffset !== 0 ) {
			this.hips.position.y -= this._appliedHipsOffset;
			this.hips.updateMatrixWorld( true );
		}
		this._hipsOffset = 0;
		this._appliedHipsOffset = 0;
		this._initialized = false;

	}

}

class LookAtIK {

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

const _textureCache = {};

// Gère la génération et le cache des textures Canvas (circle, square, disc) ainsi que la création des poignées Sprite.

class GizmoSprite {

	static getTexture( shape = 'circle' ) {

		if ( _textureCache[ shape ] ) return _textureCache[ shape ];

		const size = 128;
		const canvas = document.createElement( 'canvas' );
		canvas.width = size;
		canvas.height = size;
		const ctx = canvas.getContext( '2d' );
		const c = size / 2;

		if ( shape === 'square' ) {
			const pad = size * 0.2;
			const w = size - pad * 2;
			ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
			ctx.fillRect( pad, pad, w, w );
			ctx.lineWidth = 8;
			ctx.strokeStyle = '#ffffff';
			ctx.strokeRect( pad, pad, w, w );
			ctx.beginPath();
			ctx.arc( c, c, 7, 0, Math.PI * 2 );
			ctx.fillStyle = '#ffffff';
			ctx.fill();
		} else if ( shape === 'disc' ) {
			const radius = size * 0.34;
			ctx.beginPath();
			ctx.arc( c, c, radius, 0, Math.PI * 2 );
			ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
			ctx.fill();
			ctx.lineWidth = 6;
			ctx.strokeStyle = '#ffffff';
			ctx.stroke();
		} else {
			const radius = size * 0.36;
			ctx.beginPath();
			ctx.arc( c, c, radius, 0, Math.PI * 2 );
			ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
			ctx.fill();
			ctx.lineWidth = 8;
			ctx.strokeStyle = '#ffffff';
			ctx.stroke();
			ctx.beginPath();
			ctx.arc( c, c, 7, 0, Math.PI * 2 );
			ctx.fillStyle = '#ffffff';
			ctx.fill();
		}

		const texture = new CanvasTexture( canvas );
		_textureCache[ shape ] = texture;
		return texture;

	}

	static create( color = 0x00ff88, scale = 0.21, shape = 'circle' ) {

		const material = new SpriteMaterial( {
			map: GizmoSprite.getTexture( shape ),
			color: color,
			transparent: true,
			depthTest: false,
			sizeAttenuation: true
		} );

		const sprite = new Sprite( material );
		sprite.scale.set( scale, scale, 1 );
		sprite.renderOrder = 999;
		return sprite;

	}

	static disposeCache() {

		for ( const key in _textureCache ) {
			_textureCache[ key ].dispose();
			delete _textureCache[ key ];
		}

	}

}

const _zUnit = new Vector3( 0, 0, 1 );

// Encapsule l'anneau rotatif orange, l'arc translucide des limites [min, max], l'aiguille et le calcul borné de rotation autour de l'axe startBones -> endBones.

class SwivelControl {

	constructor( solver, label = 'limb', size = 0.08 ) {

		this.solver = solver;
		this.size = size;

		this.totalAngle = 0;
		this.lastAngle = 0;
		this.dragStartQuat = new Quaternion();

		this._tmpStart = new Vector3();
		this._tmpEnd = new Vector3();
		this._tmpAxis = new Vector3();
		this._tmpAlignQuat = new Quaternion();
		this._tmpTwistQuat = new Quaternion();

		// 1. Anneau rotatif manipulable (Torus)
		this._ringGeo = new TorusGeometry( size * 0.4, size * 0.1, 10, 28 );
		this._ringMat = new MeshBasicMaterial( {
			color: 0xffaa00,
			depthTest: false,
			transparent: true,
			opacity: 0.9
		} );

		this.handle = new Mesh( this._ringGeo, this._ringMat );
		this.handle.name = `${label}_swivel`;
		this.handle.renderOrder = 999;
		this.handle.userData.isSwivelHandle = true;
		this.handle.userData.swivelControl = this;

		// 2. Visuel des limites angulaires (éventail + butées + aiguille)
		const limits = solver.swivelLimits || [ -90, 90 ];
		const minRad = limits[ 0 ] * ( Math.PI / 180 );
		const maxRad = limits[ 1 ] * ( Math.PI / 180 );
		this.limitGroup = this._buildLimitVisual( minRad, maxRad );

	}

	_buildLimitVisual( minRad, maxRad ) {

		const group = new Group();
		const radius = this.size * 1.45;
		const span = Math.max( 0.01, maxRad - minRad );
		const offset = Math.PI * 0.5;

		const sectorGeo = new CircleGeometry( radius, 32, minRad + offset, span );
		const sectorMat = new MeshBasicMaterial( {
			color: 0xffaa00,
			transparent: true,
			opacity: 0.18,
			side: DoubleSide,
			depthTest: false
		} );
		const sector = new Mesh( sectorGeo, sectorMat );
		sector.renderOrder = 997;
		group.add( sector );

		const pts = [
			new Vector3( 0, 0, 0 ),
			new Vector3( Math.cos( minRad + offset ) * radius, Math.sin( minRad + offset ) * radius, 0 ),
			new Vector3( 0, 0, 0 ),
			new Vector3( Math.cos( maxRad + offset ) * radius, Math.sin( maxRad + offset ) * radius, 0 )
		];
		const ticksGeo = new BufferGeometry().setFromPoints( pts );
		const ticksMat = new LineBasicMaterial( {
			color: 0xffaa00,
			transparent: true,
			opacity: 0.85,
			depthTest: false
		} );
		const ticks = new LineSegments( ticksGeo, ticksMat );
		ticks.renderOrder = 998;
		group.add( ticks );

		const needleGeo = new BufferGeometry().setFromPoints( [
			new Vector3( 0, 0, 0 ),
			new Vector3( 0, radius * 1.08, 0 )
		] );
		const needleMat = new LineBasicMaterial( {
			color: 0xffffff,
			depthTest: false
		} );
		this.needle = new Line( needleGeo, needleMat );
		this.needle.renderOrder = 999;
		group.add( this.needle );

		this._limitGeos = [ sectorGeo, ticksGeo, needleGeo ];
		this._limitMats = [ sectorMat, ticksMat, needleMat ];
		group.visible = false;

		return group;

	}

	beginDrag() {

		this.dragStartQuat.copy( this.handle.quaternion );
		this.lastAngle = 0;

	}

	syncFromHandle() {

		const solver = this.solver;
		if ( !solver.goal ) return;

		solver.startBones.getWorldPosition( this._tmpStart );
		solver.endBones.getWorldPosition( this._tmpEnd );

		this._tmpAxis.subVectors( this._tmpEnd, this._tmpStart );
		if ( this._tmpAxis.lengthSq() < 1e-8 ) return;
		this._tmpAxis.normalize();

		this._tmpAlignQuat.copy( this.dragStartQuat ).invert();
		this._tmpTwistQuat.copy( this._tmpAlignQuat ).multiply( this.handle.quaternion );

		const currentAngle = 2 * Math.atan2( this._tmpTwistQuat.z, this._tmpTwistQuat.w );
		let delta = currentAngle - this.lastAngle;
		if ( delta > Math.PI ) delta -= Math.PI * 2;
		if ( delta < -Math.PI ) delta += Math.PI * 2;
		this.lastAngle = currentAngle;

		const limits = solver.swivelLimits || [ -90, 90 ];
		const minRad = limits[ 0 ] * ( Math.PI / 180 );
		const maxRad = limits[ 1 ] * ( Math.PI / 180 );

		const prevTotal = this.totalAngle;
		const nextTotal = Math.max( minRad, Math.min( maxRad, prevTotal + delta ) );
		const appliedDelta = nextTotal - prevTotal;

		if ( Math.abs( appliedDelta ) < 1e-6 ) return;

		this.totalAngle = nextTotal;
		solver.swivelAngle = nextTotal * ( 180 / Math.PI );

		this._tmpTwistQuat.setFromAxisAngle( this._tmpAxis, appliedDelta );
		if ( solver.goal.isObject3D ) {
			solver.goal.position.sub( this._tmpStart ).applyQuaternion( this._tmpTwistQuat ).add( this._tmpStart );
			solver.goal.updateMatrixWorld( true );
		} else {
			solver.goal.sub( this._tmpStart ).applyQuaternion( this._tmpTwistQuat ).add( this._tmpStart );
		}

		if ( solver.syncPoleOffset ) solver.syncPoleOffset();

	}

	update( isSelected ) {

		this.solver.startBones.getWorldPosition( this._tmpStart );
		this.solver.endBones.getWorldPosition( this._tmpEnd );

		this.handle.position.copy( this._tmpStart );
		this._tmpAxis.subVectors( this._tmpEnd, this._tmpStart );

		if ( this._tmpAxis.lengthSq() > 1e-8 ) {
			this._tmpAxis.normalize();
			this._tmpAlignQuat.setFromUnitVectors( _zUnit, this._tmpAxis );

			if ( !isSelected ) {
				this._tmpTwistQuat.setFromAxisAngle( _zUnit, this.totalAngle );
				this.handle.quaternion.copy( this._tmpAlignQuat ).multiply( this._tmpTwistQuat );
			}

			this.limitGroup.visible = isSelected;
			this.limitGroup.position.copy( this._tmpStart );
			this.limitGroup.quaternion.copy( this._tmpAlignQuat );
			this.needle.rotation.z = this.totalAngle;
		}

	}

	dispose() {

		this._ringGeo.dispose();
		this._ringMat.dispose();
		for ( let i = 0; i < this._limitGeos.length; i ++ ) this._limitGeos[ i ].dispose();
		for ( let i = 0; i < this._limitMats.length; i ++ ) this._limitMats[ i ].dispose();

	}

}

// Encapsule le rendu et la synchronisation d'un seul membre/solver (IKSolver ou HISolver) : poignée cible,
//  ligne des os + articulations, et soit le pole classique (losange orange), soit un SwivelControl.

class LimbGizmo {

	constructor( solver, label = 'limb', size = 0.08 ) {

		this.solver = solver;
		this.label = label;
		this.size = size;

		this.group = new Group();
		this.group.name = `${label}_gizmo`;
		this.handles = [];

		this._tmpVec = new Vector3();
		this._tmpEnd = new Vector3();

		// Géométries et matériaux partagés pour ce membre
		this._lineMat = new LineBasicMaterial( {
			color: 0x00ccff,
			depthTest: false,
			transparent: true,
			opacity: 0.85
		} );

		this._poleLineMat = new LineDashedMaterial( {
			color: 0xffaa00,
			dashSize: size,
			gapSize: size * 0.5,
			depthTest: false,
			transparent: true,
			opacity: 0.6
		} );

		this._jointGeo = new SphereGeometry( size * 0.4, 8, 8 );
		this._poleGeo = null;
		this._poleMat = null;

		this.targetHandle = null;
		this.poleHandle = null;
		this.swivelControl = null;
		this.poleLine = null;
		this.boneLine = null;
		this.joints = [];

		this._build();

	}

	_build() {

		const solver = this.solver;
		const label = this.label;

		// 1. Poignée Target (sans remplacer solver.target pour rester synchro avec BipedIK / CreatureIK)
		this.targetHandle = GizmoSprite.create( 0xFF6010, this.size * 1.4, 'circle' );
		this.targetHandle.name = `${label}_target`;

		if ( !solver.target ) {
			solver.target = new Group();
			solver.endBones.getWorldPosition( solver.target.position );
		}

		if ( solver.target.isObject3D ) {
			solver.target.getWorldPosition( this.targetHandle.position );
		} else {
			this.targetHandle.position.copy( solver.target );
		}

		this.group.add( this.targetHandle );
		this.handles.push( this.targetHandle );

		// 2. Contrôle du plan : SwivelControl (anneau rotatif) OU Pole classique (losange)
		if ( solver.isIKSolver && solver.goal ) {

			if ( solver.useSwivel ) {
				this.swivelControl = new SwivelControl( solver, label, this.size );
				this.group.add( this.swivelControl.handle );
				this.group.add( this.swivelControl.limitGroup );
				this.handles.push( this.swivelControl.handle );
			} else {
				this._poleGeo = new OctahedronGeometry( this.size * 0.7, 0 );
				this._poleMat = new MeshBasicMaterial( {
					color: 0xffaa00,
					wireframe: true,
					depthTest: false,
					transparent: true,
					opacity: 0.9
				} );

				this.poleHandle = new Mesh( this._poleGeo, this._poleMat );
				this.poleHandle.name = `${label}_pole`;
				this.poleHandle.renderOrder = 999;

				if ( solver.goal.isObject3D ) {
					solver.goal.getWorldPosition( this.poleHandle.position );
				} else {
					this.poleHandle.position.copy( solver.goal );
				}

				this.group.add( this.poleHandle );
				this.handles.push( this.poleHandle );
			}

			const poleGeo = new BufferGeometry().setFromPoints( [ new Vector3(), new Vector3() ] );
			this.poleLine = new Line( poleGeo, this._poleLineMat );
			this.poleLine.renderOrder = 998;
			this.group.add( this.poleLine );

		}

		// 3. Ligne de squelette et sphères d'articulations
		const numPoints = solver.bones.length;
		const positions = new Float32Array( numPoints * 3 );
		const boneGeo = new BufferGeometry();
		boneGeo.setAttribute( 'position', new BufferAttribute( positions, 3 ) );

		this.boneLine = new Line( boneGeo, this._lineMat );
		this.boneLine.frustumCulled = false;
		this.boneLine.renderOrder = 998;
		this.group.add( this.boneLine );

		for ( let i = 0; i < numPoints; i ++ ) {
			const jMesh = new Mesh( this._jointGeo, this._lineMat );
			jMesh.renderOrder = 998;
			this.group.add( jMesh );
			this.joints.push( jMesh );
		}

	}

	onHandleChange( selectedHandle ) {

		const solver = this.solver;

		if ( selectedHandle === this.targetHandle ) {
			if ( solver.target.isObject3D ) solver.target.position.copy( this.targetHandle.position );
			else solver.target.copy( this.targetHandle.position );
			return true;
		}

		if ( selectedHandle === this.poleHandle ) {
			if ( solver.goal.isObject3D ) solver.goal.position.copy( this.poleHandle.position );
			else solver.goal.copy( this.poleHandle.position );
			if ( solver.syncPoleOffset ) solver.syncPoleOffset();
			return true;
		}

		if ( this.swivelControl && selectedHandle === this.swivelControl.handle ) {
			this.swivelControl.syncFromHandle();
			return true;
		}

		return false;

	}

	update( selectedHandle ) {

		const solver = this.solver;

		// 1. Synchronisation cible
		if ( selectedHandle === this.targetHandle ) {
			if ( solver.target.isObject3D ) solver.target.position.copy( this.targetHandle.position );
			else solver.target.copy( this.targetHandle.position );
		} else if ( solver.target ) {
			if ( solver.target.isObject3D ) solver.target.getWorldPosition( this.targetHandle.position );
			else this.targetHandle.position.copy( solver.target );
		}

		// 2. Ligne des os et articulations
		const attr = this.boneLine.geometry.attributes.position;
		for ( let j = 0; j < solver.bones.length; j ++ ) {
			solver.bones[ j ].getWorldPosition( this._tmpVec );
			attr.setXYZ( j, this._tmpVec.x, this._tmpVec.y, this._tmpVec.z );
			this.joints[ j ].position.copy( this._tmpVec );
		}
		attr.needsUpdate = true;

		// 3. Pole ou Swivel
		if ( this.poleHandle && this.poleLine ) {
			if ( selectedHandle === this.poleHandle ) {
				if ( solver.goal.isObject3D ) solver.goal.position.copy( this.poleHandle.position );
				else solver.goal.copy( this.poleHandle.position );
			} else if ( solver.goal ) {
				if ( solver.goal.isObject3D ) solver.goal.getWorldPosition( this.poleHandle.position );
				else this.poleHandle.position.copy( solver.goal );
			}

			const midIndex = Math.floor( solver.bones.length * 0.5 );
			solver.bones[ midIndex ].getWorldPosition( this._tmpVec );

			const pAttr = this.poleLine.geometry.attributes.position;
			pAttr.setXYZ( 0, this._tmpVec.x, this._tmpVec.y, this._tmpVec.z );
			pAttr.setXYZ( 1, this.poleHandle.position.x, this.poleHandle.position.y, this.poleHandle.position.z );
			pAttr.needsUpdate = true;
			this.poleLine.computeLineDistances();
		} else if ( this.swivelControl && this.poleLine ) {
			solver.startBones.getWorldPosition( this._tmpVec );
			solver.endBones.getWorldPosition( this._tmpEnd );

			const pAttr = this.poleLine.geometry.attributes.position;
			pAttr.setXYZ( 0, this._tmpVec.x, this._tmpVec.y, this._tmpVec.z );
			pAttr.setXYZ( 1, this._tmpEnd.x, this._tmpEnd.y, this._tmpEnd.z );
			pAttr.needsUpdate = true;
			this.poleLine.computeLineDistances();

			this.swivelControl.update( selectedHandle === this.swivelControl.handle );
		}

	}

	dispose() {

		this.boneLine.geometry.dispose();
		if ( this.poleLine ) this.poleLine.geometry.dispose();
		if ( this._poleGeo ) this._poleGeo.dispose();
		if ( this._poleMat ) this._poleMat.dispose();
		if ( this.swivelControl ) this.swivelControl.dispose();

		this._jointGeo.dispose();
		this._lineMat.dispose();
		this._poleLineMat.dispose();

	}

}

// Orchestrateur léger qui gère le Raycaster, TransformControls, la liste de LimbGizmo et les cibles libres (addTarget / applyCustomTargets).

class IKGizmo {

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

const _quad = new PlaneGeometry();
const _cyl = new CylinderGeometry( 1, 1, 1 );
_cyl.rotateX( Math.PI / 2 );

const _dummy = new Object3D();
const _v1 = new Vector3();
const _v2 = new Vector3();
const _color = new Color();


class WiggleHelper extends Object3D {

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

var FIK = /*#__PURE__*/Object.freeze({
	__proto__: null,
	BipedIK: BipedIK,
	Bone2D: Bone2D,
	Bone3D: Bone3D,
	BoneHelper: BoneHelper,
	Chain2D: Chain2D,
	Chain3D: Chain3D,
	CreatureIK: CreatureIK,
	DOWN: DOWN,
	END: END,
	FootPlacement: FootPlacement,
	GLOBAL_ABSOLUTE: GLOBAL_ABSOLUTE,
	GLOBAL_HINGE: GLOBAL_HINGE,
	GLOBAL_ROTOR: GLOBAL_ROTOR,
	HISolver: HISolver,
	IKGizmo: IKGizmo,
	IKSolver: IKSolver,
	J_BALL: J_BALL,
	J_GLOBAL: J_GLOBAL,
	J_LOCAL: J_LOCAL,
	Joint2D: Joint2D,
	Joint3D: Joint3D,
	LEFT: LEFT,
	LOCAL_ABSOLUTE: LOCAL_ABSOLUTE,
	LOCAL_HINGE: LOCAL_HINGE,
	LOCAL_RELATIVE: LOCAL_RELATIVE,
	LOCAL_ROTOR: LOCAL_ROTOR,
	LookAtIK: LookAtIK,
	MAX_VALUE: MAX_VALUE,
	NONE: NONE,
	PRECISION: PRECISION,
	PRECISION_DEG: PRECISION_DEG,
	REVISION: REVISION,
	RIGHT: RIGHT,
	START: START,
	Spring: Spring,
	SpringTarget: SpringTarget,
	Structure2D: Structure2D,
	Structure3D: Structure3D,
	Tools: Tools,
	UP: UP,
	V2: Vector2,
	V3: Vector3,
	WiggleBone: WiggleBone,
	WiggleChain: WiggleChain,
	WiggleHelper: WiggleHelper,
	WiggleManager: WiggleManager,
	X_AXE: X_AXE,
	X_NEG: X_NEG,
	Y_AXE: Y_AXE,
	Y_NEG: Y_NEG,
	Z_AXE: Z_AXE,
	Z_NEG: Z_NEG,
	math: math
});

export { BipedIK, Bone2D, Bone3D, BoneHelper, Chain2D, Chain3D, CreatureIK, DOWN, END, FIK, FootPlacement, GLOBAL_ABSOLUTE, GLOBAL_HINGE, GLOBAL_ROTOR, HISolver, IKGizmo, IKSolver, J_BALL, J_GLOBAL, J_LOCAL, Joint2D, Joint3D, LEFT, LOCAL_ABSOLUTE, LOCAL_HINGE, LOCAL_RELATIVE, LOCAL_ROTOR, LookAtIK, MAX_VALUE, NONE, PRECISION, PRECISION_DEG, REVISION, RIGHT, START, Spring, SpringTarget, Structure2D, Structure3D, Tools, UP, WiggleBone, WiggleChain, WiggleHelper, WiggleManager, X_AXE, X_NEG, Y_AXE, Y_NEG, Z_AXE, Z_NEG, math };
