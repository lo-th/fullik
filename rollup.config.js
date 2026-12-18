import terser from '@rollup/plugin-terser';

export default [
	{
		input: 'src/FIK.js',
		external: ['three'],
		output: {
			format: 'umd',
			name: 'FIK',
			globals: { three: 'THREE' },
			file: 'build/fik.min.js',
			plugins: [terser()]
		}
	},
	{
		input: 'src/FIK.module.js',
		external: ['three'],
		output: [
			{
				format: 'esm',
				file: 'build/fik.module.js'
			},
			{
				format: 'esm',
				file: 'build/fik.module.min.js',
				plugins: [terser()]
			}
		]
	}
];