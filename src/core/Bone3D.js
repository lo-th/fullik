import { Vector3 } from 'three';
import { END } from '../constants.js';
import { Joint3D } from './Joint3D.js';

export class Bone3D {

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
