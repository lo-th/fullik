import { Vector3, Matrix3 } from 'three';
import { NONE, GLOBAL_ROTOR, GLOBAL_HINGE, LOCAL_ROTOR, LOCAL_HINGE, J_BALL, J_GLOBAL, J_LOCAL, END, MAX_VALUE } from '../constants.js';
import { math } from '../math/Math.js';
//import { V3 } from '../math/V3.js';
//import { M3 } from '../math/M3.js';
import { Bone3D } from './Bone3D.js';
import { Tools } from './Tools.js';

// Vecteurs temporaires partagés pour zéro allocation dans solveIK
const _dir = new Vector3();
const _prevDir = new Vector3();
const _hingeRot = new Vector3();
const _hingeRef = new Vector3();
const _pos = new Vector3();

export class Chain3D {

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

        _dir.copy( DirectionUV ).normalize();
        _hingeRot.copy( HingeRotationAxis ).normalize();

        const bone = new Bone3D( this.bones[ this.numBones - 1 ].end, undefined, _dir, length, this.color );

        type = type || 'global';
        bone.joint.setHinge( type === 'global' ? J_GLOBAL : J_LOCAL, _hingeRot, clockwiseDegs, anticlockwiseDegs, hingeReferenceAxis );

        this.addBone( bone );

    }

    addConsecutiveRotorConstrainedBone( boneDirectionUV, length, constraintAngleDegs ) {

        if ( this.numBones === 0 ) return;

        _dir.copy( boneDirectionUV ).normalize();
        const bone = new Bone3D( this.bones[ this.numBones - 1 ].end, undefined, _dir, length );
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
                bone.getDirectionUV( _dir ).negate();

                switch ( jointType ) {

                    case J_BALL:
                        math.limitAngle( _dir, _prevDir, joint.rotor );
                        break;

                    case J_GLOBAL:
                        _dir.projectOnPlane( joint.rotationAxisUV ).normalize();
                        break;

                    case J_LOCAL:
                        if ( i > 0 ) {
                            bones[ i - 1 ].getDirectionUV( _prevDir );
                            math.createRotationMatrix( _prevDir, tmpMtx );
                            _hingeRot.copy( joint.rotationAxisUV ).applyMatrix3( tmpMtx ).normalize();
                        } else {
                            _hingeRot.copy( this.baseboneRelativeConstraintUV );
                        }
                        _dir.projectOnPlane( _hingeRot ).normalize();
                        break;

                }

                _pos.copy( bone.end ).addScaledVector( _dir, boneLength );
                bone.setStartLocation( _pos );

                if ( i > 0 ) bones[ i - 1 ].setEndLocation( _pos );

            } else {

                bone.setEndLocation( target );
                bone.getDirectionUV( _dir ).negate();

                switch ( jointType ) {

                    case J_BALL:
                        break;

                    case J_GLOBAL:
                        _dir.projectOnPlane( joint.rotationAxisUV ).normalize();
                        break;

                    case J_LOCAL:
                        if ( i > 0 ) {
                            bones[ i - 1 ].getDirectionUV( _prevDir );
                            math.createRotationMatrix( _prevDir, tmpMtx );
                            _hingeRot.copy( joint.rotationAxisUV ).applyMatrix3( tmpMtx ).normalize();
                            _dir.projectOnPlane( _hingeRot ).normalize();
                        }
                        break;

                }

                _pos.copy( target ).addScaledVector( _dir, boneLength );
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

                bone.getDirectionUV( _dir );
                bones[ i - 1 ].getDirectionUV( _prevDir );

                switch ( jointType ) {

                    case J_BALL:
                        math.limitAngle( _dir, _prevDir, joint.rotor );
                        break;

                    case J_GLOBAL:
                        _hingeRot.copy( joint.rotationAxisUV );
                        _hingeRef.copy( joint.referenceAxisUV );

                        _dir.projectOnPlane( _hingeRot ).normalize();
                        if ( !joint.freeHinge ) math.constrainedUV( _dir, _hingeRef, _hingeRot, joint.min, joint.max );
                        break;

                    case J_LOCAL:
                        math.createRotationMatrix( _prevDir, tmpMtx );

                        _hingeRot.copy( joint.rotationAxisUV ).applyMatrix3( tmpMtx ).normalize();
                        _hingeRef.copy( joint.referenceAxisUV ).applyMatrix3( tmpMtx ).normalize();

                        _dir.projectOnPlane( _hingeRot ).normalize();
                        if ( !joint.freeHinge ) math.constrainedUV( _dir, _hingeRef, _hingeRot, joint.min, joint.max );
                        break;

                }

                _pos.copy( bone.start ).addScaledVector( _dir, boneLength );
                bone.setEndLocation( _pos );

                if ( i < lastIdx ) bones[ i + 1 ].setStartLocation( _pos );

            } else {

                if ( this.fixedBaseMode ) {

                    bone.setStartLocation( this.baseLocation );

                } else {

                    bone.getDirectionUV( _dir );
                    _pos.copy( bone.end ).addScaledVector( _dir, -boneLength );
                    bone.setStartLocation( _pos );

                }

                bone.getDirectionUV( _dir );

                switch ( this.baseboneConstraintType ) {

                    case NONE:
                        break;

                    case GLOBAL_ROTOR:
                        math.limitAngle( _dir, this.baseboneConstraintUV, joint.rotor );
                        break;

                    case LOCAL_ROTOR:
                        math.limitAngle( _dir, this.baseboneRelativeConstraintUV, joint.rotor );
                        break;

                    case GLOBAL_HINGE:
                        _hingeRot.copy( joint.rotationAxisUV );
                        _hingeRef.copy( joint.referenceAxisUV );

                        _dir.projectOnPlane( _hingeRot ).normalize();
                        if ( !joint.freeHinge ) math.constrainedUV( _dir, _hingeRef, _hingeRot, joint.min, joint.max );
                        break;

                    case LOCAL_HINGE:
                        _hingeRot.copy( this.baseboneRelativeConstraintUV );
                        _hingeRef.copy( this.baseboneRelativeReferenceConstraintUV );

                        _dir.projectOnPlane( _hingeRot ).normalize();
                        if ( !joint.freeHinge ) math.constrainedUV( _dir, _hingeRef, _hingeRot, joint.min, joint.max );
                        break;

                }

                _pos.copy( bone.start ).addScaledVector( _dir, boneLength );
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
