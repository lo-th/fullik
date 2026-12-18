tell("Demo 0 - stress test.");

let n = 200;
let pi = Math.PI;
let numBones = 20;
let x, y, r = 100, r2 = 95;
let v1, v2, uv

let color = new THREE.Color();

for( let j=0; j < n; j++ ){

	x = Math.cos( 2 * j * pi / n ); 
	y = Math.sin( 2 * j * pi / n );

	v1 = new FIK.V2( x*r, y*r );
	v2 = new FIK.V2( x*r2, y*r2 );

	const hue = j / n;

	color.setHSL( hue, 1.0, 0.25 );


	let chain = new FIK.Chain2D( color.getHex() );
	let boneLength = 5;
	let basebone = new FIK.Bone2D( v1, v2 );  
	chain.addBone( basebone );

	uv = v2.min( v1 ).normalize();

	for( let i=0; i<numBones; i++){

		const t = ( i + 1 ) / numBones;
		const lightness = 0.25 + t * 0.50;
		color.setHSL( hue, 1.0, lightness );

	    chain.addConsecutiveBone( uv, boneLength, 60, 60, color.getHex() );

	}

	// The the chain to have a fixed base location and, finally, add the chain to the structure
	chain.setFixedBaseMode(true);

	// Finally, add the chain to the structure
	solver.add( chain, target, true );

}