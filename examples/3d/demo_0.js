tell( "Demo 1 - Spherical Chromatic Unconstrained Bones" );

const numChains = 200;
const numBones = 20;
const radius = 100;
const boneLength = 4.5;
const goldenAngle = Math.PI * ( 3 - Math.sqrt( 5 ) );
const color = new THREE.Color();

for ( let i = 0; i < numChains; i ++ ) {

    // Répartition uniforme sur la sphère (Sphère de Fibonacci)
    const y = 1 - ( i / ( numChains - 1 ) ) * 2;
    const rAtY = Math.sqrt( 1 - y * y );
    const theta = goldenAngle * i;

    const nx = Math.cos( theta ) * rAtY;
    const nz = Math.sin( theta ) * rAtY;

    // Position de départ sur la sphère et direction pointant vers le centre (0, 0, 0)
    const startLoc = new FIK.V3( nx * radius, y * radius, nz * radius );
    const inwardDir = new FIK.V3( -nx, -y, -nz ).normalize();
    const endLoc = FIK.math.stretchVector( startLoc, inwardDir, boneLength );

    // Teinte selon l'angle autour de la sphère (cercle chromatique)
    const hue = ( ( theta % ( Math.PI * 2 ) ) + Math.PI * 2 ) % ( Math.PI * 2 ) / ( Math.PI * 2 );

    // Couleur sombre à la surface (L = 0.25) vers lumineuse à la pointe intérieure (L = 0.80)
    color.setHSL( hue, 1.0, 0.25 );
    const chain = new FIK.Chain3D( color.getHex() );

    const basebone = new FIK.Bone3D( startLoc, endLoc, color.getHex() );
    chain.addBone( basebone );

    for ( let j = 0; j < numBones; j ++ ) {

        const t = ( j + 1 ) / numBones;
        const lightness = 0.25 + t * 0.55;
        color.setHSL( hue, 1.0, lightness );

        chain.addConsecutiveBone( inwardDir, boneLength, color.getHex() );

    }

    chain.setFixedBaseMode( true );
    solver.add( chain, target, true );

}