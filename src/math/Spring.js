export class Spring {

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
