import { math } from '../math/Math.js';
import { J_LOCAL } from '../constants.js';

export class Joint2D {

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
