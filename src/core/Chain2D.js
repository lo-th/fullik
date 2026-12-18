import { Vector2 } from 'three';
import { NONE, GLOBAL_ABSOLUTE, LOCAL_ABSOLUTE, END, J_LOCAL, MAX_VALUE } from '../constants.js';
import { math } from '../math/Math.js';
//import { V2 } from '../math/V2.js';
import { Bone2D } from './Bone2D.js';
import { Tools } from './Tools.js';

// Vecteurs temporaires partagés pour zéro allocation dans solveIK
const _dir = new Vector2();
const _base = new Vector2();
const _pos$1 = new Vector2();

export class Chain2D {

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
            bone.getDirectionUV( _dir );
            math.validateDirectionUV( _dir );

            const len = bone.length;
            math.validateLength( len );

            const prevBoneEnd = this.bones[ this.numBones - 1 ].end;

            bone.setStartLocation( prevBoneEnd );
            bone.end.copy( prevBoneEnd ).addScaledVector( _dir, len );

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

                bone.getDirectionUV( _dir ).negate();

                if ( bone.joint.coordinateSystem === J_LOCAL ) {
                    nextBone.getDirectionUV( _base ).negate();
                } else {
                    _base.copy( bone.getGlobalConstraintUV() ).negate();
                }

                math.constrainedUV2D( _dir, _base, nextBone.joint.min, nextBone.joint.max );

                _pos$1.copy( bone.end ).addScaledVector( _dir, boneLength );
                bone.setStartLocation( _pos$1 );

                if ( i > 0 ) bones[ i - 1 ].setEndLocation( _pos$1 );

            } else {

                bone.setEndLocation( target );
                bone.getDirectionUV( _dir ).negate();

                if ( i > 0 ) {

                    if ( bone.joint.coordinateSystem === J_LOCAL ) {
                        bones[ i - 1 ].getDirectionUV( _base ).negate();
                    } else {
                        _base.copy( bone.getGlobalConstraintUV() ).negate();
                    }
                    math.constrainedUV2D( _dir, _base, bone.joint.min, bone.joint.max );

                } else if ( bone.joint.coordinateSystem !== J_LOCAL ) {
                    _base.copy( bone.getGlobalConstraintUV() ).negate();
                    math.constrainedUV2D( _dir, _base, bone.joint.min, bone.joint.max );
                }

                _pos$1.copy( bone.end ).addScaledVector( _dir, boneLength );
                bone.setStartLocation( _pos$1 );

                if ( i > 0 ) bones[ i - 1 ].setEndLocation( _pos$1 );

            }

        }

        // ---------- Backward pass from base to end effector -----------
        for ( i = 0; i < n; i ++ ) {

            bone = bones[ i ];
            boneLength = bone.length;

            if ( i !== 0 ) {

                bone.getDirectionUV( _dir );
                if ( bone.joint.coordinateSystem === J_LOCAL ) {
                    bones[ i - 1 ].getDirectionUV( _base );
                } else {
                    _base.copy( bone.getGlobalConstraintUV() );
                }

                math.constrainedUV2D( _dir, _base, bone.joint.min, bone.joint.max );
                _pos$1.copy( bone.start ).addScaledVector( _dir, boneLength );
                bone.setEndLocation( _pos$1 );
                if ( i < lastIdx ) bones[ i + 1 ].setStartLocation( _pos$1 );

            } else {

                if ( this.fixedBaseMode ) {
                    bone.setStartLocation( this.baseLocation );
                } else {
                    bone.getDirectionUV( _dir );
                    _pos$1.copy( bone.end ).addScaledVector( _dir, -boneLength );
                    bone.setStartLocation( _pos$1 );
                }
                bone.getDirectionUV( _dir );

                if ( this.baseboneConstraintType === NONE ) {
                    _pos$1.copy( bone.start ).addScaledVector( _dir, boneLength );
                    bone.setEndLocation( _pos$1 );
                    if ( n > 1 ) bones[ 1 ].setStartLocation( _pos$1 );
                } else {
                    _base.copy(
                        this.baseboneConstraintType === LOCAL_ABSOLUTE
                            ? this.baseboneRelativeConstraintUV
                            : this.baseboneConstraintUV
                    );
                    math.constrainedUV2D( _dir, _base, bone.joint.min, bone.joint.max );
                    _pos$1.copy( bone.start ).addScaledVector( _dir, boneLength );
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
