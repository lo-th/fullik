import { Vector3, Quaternion } from 'three';

import { J_LOCAL, J_GLOBAL } from '../constants.js';
import { math } from '../math/Math.js';
import { Structure3D } from '../core/Structure3D.js';
import { Chain3D } from '../core/Chain3D.js';
import { Bone3D } from '../core/Bone3D.js';
import { Tools } from '../core/Tools.js';

import { WiggleManager } from '../wiggle/WiggleManager.js';

export class IKSolver {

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
