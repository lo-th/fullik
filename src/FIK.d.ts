// --- CONSTANTS ---
export const NONE: number;
export const GLOBAL_ROTOR: number;
export const GLOBAL_HINGE: number;
export const LOCAL_ROTOR: number;
export const LOCAL_HINGE: number;
export const GLOBAL_ABSOLUTE: number;
export const LOCAL_RELATIVE: number;
export const LOCAL_ABSOLUTE: number;
export const J_BALL: number;
export const J_GLOBAL: number;
export const J_LOCAL: number;
export const START: number;
export const END: number;
export const MAX_VALUE: number;
export const PRECISION: number;
export const PRECISION_DEG: number;
export const UP: V2;

// --- MATH ---
export class V2 {
	isVector2: boolean;
	x: number;
	y: number;
	constructor( x?: number, y?: number );
	set( x?: number, y?: number ): this;
	copy( v: V2 ): this;
	clone(): V2;
	add( v: V2 ): this;
	addVectors( a: V2, b: V2 ): this;
	addScaledVector( v: V2, s: number ): this;
	min( v: V2 ): this;
	subVectors( a: V2, b: V2 ): this;
	plus( v: V2 ): V2;
	minus( v: V2 ): V2;
	multiplyScalar( scalar: number ): this;
	divideScalar( scalar: number ): this;
	negate(): this;
	dot( v: V2 ): number;
	cross( v: V2 ): number;
	lengthSq(): number;
	length(): number;
	normalize(): this;
	normalised(): V2;
	distanceTo( v: V2 ): number;
	rotate( angle: number ): this;
	angleTo( v: V2 ): number;
	getSignedAngle( v: V2 ): number;
}

export class V3 {
	isVector3: boolean;
	x: number;
	y: number;
	z: number;
	constructor( x?: number, y?: number, z?: number );
	set( x?: number, y?: number, z?: number ): this;
	zero(): this;
	copy( v: V3 ): this;
	clone(): V3;
	add( v: V3 ): this;
	addVectors( a: V3, b: V3 ): this;
	addScaledVector( v: V3, s: number ): this;
	min( v: V3 ): this;
	subVectors( a: V3, b: V3 ): this;
	plus( v: V3 ): V3;
	minus( v: V3 ): V3;
	multiplyScalar( scalar: number ): this;
	divideScalar( scalar: number ): this;
	negate(): this;
	dot( v: V3 ): number;
	cross( v: V3 ): V3;
	crossVectors( a: V3, b: V3 ): this;
	lengthSq(): number;
	length(): number;
	normalize(): this;
	normalised(): V3;
	distanceTo( v: V3 ): number;
	projectOnPlane( planeNormal: V3 ): this;
	applyM3( m: M3 ): this;
	applyQuaternion( q: Q ): this;
	angleTo( v: V3 ): number;
	limitAngle( base: V3, mtx: M3, max: number ): this;
}

export class M3 {
	isMatrix3: boolean;
	elements: number[];
	constructor( n11?: number, n12?: number, n13?: number, n21?: number, n22?: number, n23?: number, n31?: number, n32?: number, n33?: number );
	identity(): this;
	createRotationMatrix( referenceDirection: V3 ): this;
	rotateAboutAxis( v: V3, angle: number, axis: V3, target?: V3 | null ): V3;
	copy( m: M3 ): this;
	clone(): M3;
}

export class Q {
	isQuaternion: boolean;
	x: number;
	y: number;
	z: number;
	w: number;
	constructor( x?: number, y?: number, z?: number, w?: number );
	set( x: number, y: number, z: number, w: number ): this;
	copy( q: Q ): this;
	clone(): Q;
	setFromAxisAngle( axis: V3, angle: number ): this;
	setFromRotationMatrix( m: M3 | any ): this;
	setFromUnitVectors( vFrom: V3, vTo: V3 ): this;
	slerp( qb: Q, t: number ): this;
	normalize(): this;
}

export const math: {
	PI: number;
	toRad: number;
	toDeg: number;
	clamp( v: number, min: number, max: number ): number;
	lerp( x: number, y: number, t: number ): number;
	nearEquals( a: number, b: number, tolerance: number ): boolean;
	genPerpendicularVectorQuick( v: V3, target?: V3 | null ): V3;
};

// --- CORE 2D & 3D ---
export class Joint2D {
	coordinateSystem: number;
	min: number;
	max: number;
	constructor( clockwise?: number, antiClockwise?: number, coordSystem?: number );
	setClockwiseConstraintDegs( angle: number ): void;
	setAnticlockwiseConstraintDegs( angle: number ): void;
}

export class Bone2D {
	start: V2;
	end: V2;
	length: number;
	joint: Joint2D;
	color: number | null;
	name: string;
	constructor( Start: V2, End?: V2 | null, directionUV?: V2, length?: number, clockwiseDegs?: number, anticlockwiseDegs?: number, color?: number );
	getDirectionUV( target?: V2 ): V2;
	getLength(): number;
}

export class Chain2D {
	bones: Bone2D[];
	numBones: number;
	chainLength: number;
	maxIteration: number;
	constructor( color?: number );
	addBone( bone: Bone2D ): void;
	addConsecutiveBone( directionUV: V2 | Bone2D, length?: number, clockwiseDegs?: number, anticlockwiseDegs?: number, color?: number ): void;
	setFixedBaseMode( value: boolean ): void;
	solveForTarget( t: V2 | { x: number; y: number } ): number;
}

export class Structure2D {
	chains: Chain2D[];
	targets: any[];
	constructor( scene?: any, THREE?: any );
	add( chain: Chain2D, target?: any, meshBone?: boolean ): void;
	connectChain( Chain: Chain2D, chainNumber: number, boneNumber: number, point?: 'start' | 'end', target?: any, meshBone?: boolean ): void;
	update(): void;
	clear(): void;
}

export class Joint3D {
	rotor: number;
	min: number;
	max: number;
	type: number;
	setAsBallJoint( angle: number ): void;
	setHinge( type: number, rotationAxis: V3, clockwise: number, anticlockwise: number, referenceAxis: V3 ): void;
}

export class Bone3D {
	start: V3;
	end: V3;
	length: number;
	joint: Joint3D;
	color: number;
	name: string;
	constructor( startLocation: V3, endLocation?: V3, directionUV?: V3, length?: number, color?: number );
	setBallJointConstraintDegs( angle: number ): void;
	getDirectionUV( target?: V3 ): V3;
}

export class Chain3D {
	bones: Bone3D[];
	numBones: number;
	chainLength: number;
	maxIteration: number;
	constructor( color?: number );
	addBone( bone: Bone3D ): void;
	addConsecutiveBone( directionUV: V3, length: number ): void;
	addConsecutiveHingedBone( DirectionUV: V3, length: number, type: 'global' | 'local', HingeRotationAxis: V3, clockwiseDegs: number, anticlockwiseDegs: number, hingeReferenceAxis: V3 ): void;
	addConsecutiveRotorConstrainedBone( boneDirectionUV: V3, length: number, constraintAngleDegs: number ): void;
	setFixedBaseMode( value: boolean ): void;
	solveForTarget( t: V3 | { x: number; y: number; z: number } ): number;
}

export class Structure3D {
	chains: Chain3D[];
	targets: any[];
	constructor( scene?: any, THREE?: any );
	add( chain: Chain3D, target?: any, meshBone?: boolean ): void;
	connectChain( Chain: Chain3D, chainNumber: number, boneNumber: number, point?: 'start' | 'end', target?: any, meshBone?: boolean, color?: number ): void;
	update(): void;
	clear(): void;
}
// --- SOLVERS & HELPERS THREE.JS ---
export interface HingeConstraintOption {
	type?: 'global' | 'local';
	axis: { x: number; y: number; z: number };
	cw?: number;
	acw?: number;
	ref?: { x: number; y: number; z: number };
}

export type BoneConstraintOption = number | { rotor: number } | HingeConstraintOption;

export interface IKSolverOptions {
	start: any;
	end: any;
	target?: any;
	goal?: any;
	pole?: any;
	swivelAngle?: number;
	weight?: number;
	damping?: number;
	lockEndRotation?: boolean;
	endRotationOffset?: any;
	angles?: BoneConstraintOption[];
	iteration?: number;
	thresholds?: { position?: number; rotation?: number };
	scene?: any;
	debug?: boolean;
	THREE?: any;
}

export class IKSolver {
	bones: any[];
	target: any;
	goal: any;
	swivelAngle: number;
	weight: number;
	damping: number;
	lockEndRotation: boolean;
	constructor( o: IKSolverOptions, THREE?: any );
	update(): void;
	dispose(): void;
}

export class HISolver {
	bones: any[];
	target: any;
	rotation: number[];
	constructor( o: {
		start: any;
		end: any;
		target?: any;
		angles?: [ number, number ][];
		plane?: 'XY' | 'ZY';
		iteration?: number;
		scene?: any;
		debug?: boolean;
	}, THREE?: any );
	update(): void;
	dispose(): void;
}

export class BipedIK {
	solvers: {
		spine?: IKSolver;
		leftArm?: IKSolver;
		rightArm?: IKSolver;
		leftLeg?: IKSolver;
		rightLeg?: IKSolver;
	};
	targets: Record<string, any>;
	poles: Record<string, any>;
	constructor( o: {
		model?: any;
		skeleton?: any;
		root?: any;
		bones?: Record<string, any>;
		targets?: Record<string, any>;
		poles?: Record<string, any>;
		damping?: number;
		spineWeight?: number;
		armWeight?: number;
		legWeight?: number;
		lockHandsRotation?: boolean;
		lockFeetRotation?: boolean;
		scene?: any;
		debug?: boolean;
		THREE?: any;
	}, THREE?: any );
	setWeight( weight: number ): void;
	setDamping( damping: number ): void;
	update(): void;
	dispose(): void;
}

export class FootPlacement {
	enabled: boolean;
	footOffset: number;
	maxStepHeight: number;
	alignToNormal: boolean;
	footSmooth: number;
	hipsSmooth: number;
	constructor( o: {
		biped?: BipedIK;
		leftLeg?: IKSolver;
		rightLeg?: IKSolver;
		hips?: any;
		colliders?: any[];
		footOffset?: number;
		rayHeight?: number;
		rayDistance?: number;
		maxStepHeight?: number;
		alignToNormal?: boolean;
		footSmooth?: number;
		hipsSmooth?: number;
		enabled?: boolean;
		THREE?: any;
	}, THREE?: any );
	update(): void;
	reset(): void;
}

export class LookAtIK {
	target: any;
	weight: number;
	damping: number;
	maxYaw: number;
	maxPitch: number;
	fadeOutAngle: number;
	constructor( o: {
		head?: any;
		bones?: any[];
		target?: any;
		forwardAxis?: any;
		upAxis?: any;
		maxYaw?: number;
		maxPitch?: number;
		fadeOutAngle?: number;
		weight?: number;
		damping?: number;
		boneWeights?: number[];
		THREE?: any;
	}, THREE?: any );
	update(): void;
}

export class IKGizmo {
	handles: any[];
	selectedHandle: any;
	constructor( o: {
		scene: any;
		camera?: any;
		domElement?: HTMLElement;
		transformControls?: any;
		orbitControls?: any;
		target?: BipedIK | IKSolver | HISolver;
		size?: number;
		THREE?: any;
	}, THREE?: any );
	add( item: BipedIK | IKSolver | HISolver ): this;
	select( handle: any ): void;
	setVisible( visible: boolean ): void;
	update(): void;
	dispose(): void;
}
