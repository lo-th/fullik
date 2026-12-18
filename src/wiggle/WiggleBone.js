import { Vector3, Quaternion } from 'three';
import { Spring } from '../math/Spring.js';

const _worldTip = new Vector3();
const _restWorldTip = new Vector3();
const _restDir = new Vector3();
const _currentDir = new Vector3();
const _deltaQuat = new Quaternion();
const _parentWorldQuat = new Quaternion();
const _invParentQuat = new Quaternion();
const _identityQuat = new Quaternion();
const _boneWorldPos = new Vector3();

export class WiggleBone {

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
