import {
    LoadingManager, FileLoader, CompressedTexture, Texture, Mesh, TextureLoader,
    SRGBColorSpace, NoColorSpace, RepeatWrapping, NearestFilter,
    EquirectangularReflectionMapping, AnimationMixer, ObjectSpaceNormalMap,
    HalfFloatType, ImageLoader
} from 'three';

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { UltraHDRLoader } from 'three/addons/loaders/UltraHDRLoader.js';

//import { MeshoptDecoder } from '../libs/meshopt_decoder.module.js';
import { DRACOLoader } from '../DRACOLoader.min.js';
//import { KTX2Loader } from '../libs/KTX2Loader.js';
import { initWasm, compress, decompress } from '../lzma-wasm.js';
import { GlbTool } from './GlbTool.js';

export const Pool = {

    manager: new LoadingManager(),
    renderer: null,
    audioCtx: null,

    inLoad: false,
    useLocal: false,
    lzmaReady: false,

    msg: '',
    
    data: new Map(),

    dracoLoader: null,
    dracoLoaderType: null,
    basisPath: './build/basis/',
    
    formatGltf: {
        draco: true,
        ktx2: false,
        meshop: false,
    },

    maxAnisotropy: 1,
    lzmaPromise: null,

    Tools: GlbTool,

    onLoad: () => {},
    onProgress: (loaded, total, progress, name) => {},
    onEnd: () => {},
    log: (msg) => {},
    materialRoot: (n) => {},

    initLzma: async () => {
        if (Pool.lzmaReady) return;
        if (!Pool.lzmaPromise) {
            Pool.lzmaPromise = initWasm().then(() => {
                Pool.lzmaReady = true;
            });
        }
        await Pool.lzmaPromise;
    },

    compress: async (buffer) => {
        if (!Pool.lzmaReady) await Pool.initLzma();
        const rawData = typeof buffer === 'string' ? new TextEncoder().encode(buffer) : new Uint8Array(buffer);
        return compress(rawData, { format: 'xz', level: 6 });
    },

    decompress: async (buffer) => {
        if (!Pool.lzmaReady) await Pool.initLzma();
        const decompressed = decompress(new Uint8Array(buffer));
        return new TextDecoder().decode(decompressed);
    },

    setSupport: (o) => {
        for (const m in o) {
            if (Object.prototype.hasOwnProperty.call(Pool.formatGltf, m)) {
                Pool.formatGltf[m] = o[m];
            }
        }
    },

    setLoadEvent: (onload, onend, onprogress) => {
        Pool.onLoad = onload || (() => {});
        Pool.onEnd = onend || (() => {});
        Pool.onProgress = onprogress || (() => {});
    },

    prefix: (type) => {
        switch (type) {
            case 'S': case 'sound': case 'mp3': case 'wav': case 'ogg': return 'S_';
            case 'I': case 'image': case 'jpg': case 'png': return 'I_';
            case 'E': case 'hdr': case 'exr': case 'env': return 'T_';
            case 'J': case 'json': return 'J_';
            case 'JS': case 'js': return 'JS_';
            case 'H': case 'bin': case 'hex': return 'H_';
            case 'O': case 'object3d': case 'glb': case 'gltf': case 'fbx': case 'obj': case 'stl': return 'O_';
            case 'M': case 'material': return 'M_';
            case 'T': case 'texture': case 'ktx2': return 'T_';
            default: return '';
        }
    },

    createElementNS: (name) => document.createElementNS('http://w3.org', name),
    exist: (name, type = '') => Pool.data.has(Pool.prefix(type) + name),
    delete: (name, type = '') => Pool.data.delete(Pool.prefix(type) + name),
    //get: (name, type = '') => Pool.data.get(Pool.prefix(type) + name),

    get: (name, type = '', o = {}) => {
        const prefix = Pool.prefix(type);
        const key = prefix + name;

        if (Pool.data.has(key)) {
            return Pool.data.get(key);
        }

        // Crée automatiquement la texture si l'image existe en mémoire
        if (prefix === 'T_') {
            return Pool.getTexture(name, o);
        }

        return undefined;
    },

    set: (name, node, type = '', direct) => {
        if (!node) {
            console.warn('Loading error on ' + name);
            return;
        }
        if (node.isMaterial) {
            type = 'material';
            node.name = name;
            Pool.materialRoot(node, direct);
        } else if (node.isTexture) {
            type = 'texture';
        } else if (node.isObject3D) {
            type = 'object3d';
        }

        if (!Pool.exist(name, type)) {
            Pool.data.set(Pool.prefix(type) + name, node);
        }
    },

    dispose: () => {
        Pool.data.forEach((node, key) => {
            if (node.isMaterial || node.isTexture) {
                node.dispose();
                Pool.data.delete(key);
            } else if (node.isObject3D) {
                node.traverse((snode) => {
                    if (snode.isMesh) {
                        if (snode.geometry) snode.geometry.dispose();
                        if (snode.material) {
                            const mats = Array.isArray(snode.material) ? snode.material : [snode.material];
                            mats.forEach((m) => m.dispose && m.dispose());
                        }
                    }
                });
                Pool.data.delete(key);
            }
        });

        Pool.clearWorkers()
    },

    getScript: (name) => Pool.get(name, 'js'),
    getMaterial: (name) => Pool.get(name, 'material'),

    getMaterials: (obj) => {
        if (typeof obj === 'string') obj = Pool.get(obj, 'O');
        return GlbTool.getMaterial(obj);
    },

    getGLB: (obj, multyMaterialGroup) => {
        if (typeof obj === 'string') obj = Pool.get(obj, 'O');
        if (!obj) return console.error('Model not found');
        if (multyMaterialGroup) GlbTool.getMesh(obj, multyMaterialGroup);
        return obj;
    },

    getMesh: (obj, multyMaterialGroup) => {
        if (typeof obj === 'string') obj = Pool.get(obj, 'O');
        if (!obj) return console.error('Model not found');
        return GlbTool.getMesh(obj, multyMaterialGroup);
    },

    getGroup: (obj, autoMesh, autoMaterial) => {
        if (typeof obj === 'string') obj = Pool.get(obj, 'O');
        return GlbTool.getGroup(obj, autoMesh, autoMaterial);
    },

    addMorph(model, morph, normal = true, relative = true) {
        if (model.isGroup) model = GlbTool.getMesh(model);
        GlbTool.autoMorph(morph, model, normal, relative);
    },

    applyMorph(modelName, meshs = null, normal = true, relative = true) {
        const model = modelName.isObject3D ? modelName : Pool.get(modelName, 'O');
        if (!meshs) meshs = Pool.getMesh(modelName);
        if (!model || !meshs) return;
        GlbTool.autoMorph(model, meshs, normal, relative);
    },

    uv2: (model) => GlbTool.uv2(model),
    symetric: (model) => GlbTool.symetric(model),
    objectSpaceNormal: (model) => { model.material.normalMapType = ObjectSpaceNormalMap; },

    _parseTextureInfo: (o) => {
        let name = o.name || '';
        let type = o.format || '';

        if (o.url) {
            const lastSlash = o.url.lastIndexOf('/');
            const lastDot = o.url.lastIndexOf('.');
            if (lastDot > lastSlash) {
                name = o.url.substring(lastSlash + 1, lastDot);
                type = o.url.substring(lastDot + 1).toLowerCase();
            } else {
                name = o.url.substring(lastSlash + 1);
            }
        }

        if (/_(c|l|u|d)/.test(name)) o.srgb = true;
        return { name, type };
    },

    textureAsync: async (o = {}) => {
        const { name, type } = Pool._parseTextureInfo(o);

        if (Pool.exist(name, 'texture')) return Pool.get(name, 'texture');
        if (Pool.exist(name, 'image')) return Pool.getTexture(name, o);

        const loader = type === 'ktx2' ? Pool.loaderKTX2() : Pool.loaderTXT();
        try {
            const texture = await loader.loadAsync(o.url);
            Pool.setTextureOption(texture, o);
            Pool.data.set('T_' + name, texture);
            return texture;
        } catch (e) {
            console.error(`Failed to load ${o.url}`, e);
            return null;
        } finally {
            // Supprime le worker KTX2 si aucun chargement global n'est en cours
            if (type === 'ktx2' && !Pool.inLoad) {
                Pool.clearKTX2();
            }
        }
    },

    texture: (o = {}) => {
        const { name, type } = Pool._parseTextureInfo(o);

        if (Pool.exist(name, 'texture')) return Pool.get(name, 'texture');
        if (Pool.exist(name, 'image')) return Pool.getTexture(name, o);

        if (type === 'ktx2') {
            const texture = new CompressedTexture();
            Pool.data.set('T_' + name, texture);

            Pool.loaderKTX2().loadAsync(o.url)
                .then((t) => {
                    texture.copy(t);
                    Pool.setTextureOption(texture, o);
                    t.dispose();
                    if (o.callback) o.callback(texture);
                })
                .catch((e) => console.error(`Failed to load KTX2 ${o.url}`, e))
                .finally(() => {
                    if (!Pool.inLoad) Pool.clearKTX2();
                });

            return texture;
        }

        const texture = new Texture();
        Pool.data.set('T_' + name, texture);

        Pool.loaderTXT().loadAsync(o.url)
            .then((t) => {
                texture.copy(t);
                Pool.setTextureOption(texture, o);
                t.dispose();
                if (o.callback) o.callback(texture);
            })
            .catch((e) => console.error(`Failed to load texture ${o.url}`, e));

        return texture;
    },

    getTexture: (name, o = {}) => {
        const k = o.quality ? o.quality + 'k_' : '';
        const fullName = k + name;

        let t = Pool.data.get('T_' + fullName);
        if (!t) {
            const im = Pool.data.get('I_' + fullName);
            if (!im) return null;

            t = new Texture(im);
            if (/_(c|d|l|u)/.test(fullName)) o.srgb = true;
            Pool.setTextureOption(t, o);
            Pool.data.set('T_' + fullName, t);
        }
        return t;
    },

    /*getTexture: (name, o = {}) => {
        const k = o.quality ? o.quality + 'k_' : '';
        const fullName = k + name;

        let t = Pool.get(fullName, 'texture');
        if (!t) {
            const im = Pool.get(fullName, 'image');
            if (!im) return null;

            t = new Texture(im);
            if (/_(c|d|l|u)/.test(fullName)) o.srgb = true;
            Pool.setTextureOption(t, o);
            Pool.data.set('T_' + fullName, t);
        }
        return t;
    },*/

    setTextureOption: (t, o = {}) => {
        t.colorSpace = o.encoding || o.srgb ? SRGBColorSpace : NoColorSpace;
        t.flipY = o.flipY ?? o.flip ?? false;

        if (o.anisotropy) {
            t.anisotropy = o.anisotropy === 'max' ? Pool.maxAnisotropy : o.anisotropy;
        }
        if (o.generateMipmaps !== undefined) t.generateMipmaps = o.generateMipmaps;
        if (o.repeat) {
            t.repeat.fromArray(o.repeat);
            t.wrapS = t.wrapT = RepeatWrapping;
        }
        if (o.center) t.center.fromArray(o.center);
        if (o.offset) t.offset.fromArray(o.offset);

        if (o.filter === 'near') {
            t.minFilter = NearestFilter;
            t.magFilter = NearestFilter;
        }

        if (o.channel) t.channel = o.channel;
        t.needsUpdate = true;
    },

    clearKTX2: () => {
        if (Pool.KTX2) {
            Pool.KTX2.dispose(); // Termine tous les Web Workers KTX2
            Pool.KTX2 = null;
        }
        if (Pool.GLTF) Pool.GLTF = null;
    },

    clearDRACO: () => {
        if (Pool.dracoLoader) {
            Pool.dracoLoader.dispose(); // Termine tous les Web Workers Draco
            Pool.dracoLoader = null;
        }
        if (Pool.GLTF) Pool.GLTF = null;
    },

    clearWorkers: () => {
        Pool.clearDRACO();
        Pool.clearKTX2();

        
    },

    loaderIMG: () => Pool.IMG || (Pool.IMG = new ImageLoader(Pool.manager)),
    loaderFILE: () => Pool.FILE || (Pool.FILE = new FileLoader(Pool.manager)),
    loaderTXT: () => Pool.TXT || (Pool.TXT = new TextureLoader(Pool.manager)),
    loaderFBX: () => Pool.FBX || (Pool.FBX = new FBXLoader(Pool.manager)),
    loaderSTL: () => Pool.STL || (Pool.STL = new STLLoader(Pool.manager)),
    loaderOBJ: () => Pool.OBJ || (Pool.OBJ = new OBJLoader(Pool.manager)),
    loaderRGBE: () => Pool.RGBE || (Pool.RGBE = new HDRLoader(Pool.manager)),
    loaderEXR: () => Pool.EXR || (Pool.EXR = new EXRLoader(Pool.manager)),
    loaderUltra: () => Pool.ULTRA || (Pool.ULTRA = new UltraHDRLoader(Pool.manager).setDataType(HalfFloatType)),

    loaderDRACO: () => {
        if (!Pool.dracoLoader) {
            if (!Pool.dracoLoaderType) {
                if (navigator.userAgentData) {
                    Pool.dracoLoaderType = 'wasm';
                } else {
                    const ua = navigator.userAgent.toLowerCase();
                    Pool.dracoLoaderType = (ua.includes('safari') && !ua.includes('chrome')) ? 'js' : 'wasm';
                }
            }
            Pool.dracoLoader = new DRACOLoader()
                .setDecoderConfig({ type: Pool.dracoLoaderType })
        }
        return Pool.dracoLoader;
    },

    /*loaderKTX2: () => {
        if (!Pool.KTX2) {
            Pool.KTX2 = new KTX2Loader(Pool.manager)
                .setTranscoderPath(Pool.basisPath)
                .detectSupport(Pool.renderer)
                .setUseLocal(Pool.useLocal);
        }
        return Pool.KTX2;
    },*/

    loaderGLTF2: () => {
        if (!Pool.GLTF2) {
            Pool.GLTF2 = new GLTFLoader(Pool.manager).setCrossOrigin('anonymous');
        }
        return Pool.GLTF2;
    },

    loaderGLTF: () => {
        if (!Pool.GLTF) {
            Pool.GLTF = new GLTFLoader(Pool.manager).setCrossOrigin('anonymous');
            if (Pool.formatGltf.draco) Pool.GLTF.setDRACOLoader(Pool.loaderDRACO());
            //if (Pool.formatGltf.ktx2) Pool.GLTF.setKTX2Loader(Pool.loaderKTX2());
        }
        return Pool.GLTF;
    },

    load: (Urls, Callback, Path = '', msg = '', quality = 0, options = {}) => {
        Pool.loadAsync(Urls, Path, msg, quality, options).then(() => {
            if (Callback) Callback();
        });
    },

    loadAsync: async (Urls, Path = '', msg = '', quality = 0, options = {}) => {

        if (typeof Path === 'object' && Path !== null) {
            options = Path;
            Path = options.path || '';
            msg = options.msg || '';
            quality = options.quality || 0;
        }

        const {
            parallel = true,
            concurrency = parallel ? 6 : 1,
            retries = 2,
            retryDelay = 500,
            onProgress = null
        } = options;

        Pool.msg = msg;
        const urls = Array.isArray(Urls) ? Urls : [Urls];
        const total = urls.length;
        let loaded = 0;

        Pool.inLoad = true;
        Pool.onLoad();

        const notifyProgress = (name) => {
            loaded++;
            const progress = total > 0 ? loaded / total : 1;
            Pool.onProgress(loaded, total, progress, name);
            if (onProgress) onProgress(loaded, total, progress, name);
        };

        const processItem = async (item) => {
            const url = Path + item;
            let name = url.substring(url.lastIndexOf('/') + 1, url.lastIndexOf('.'));
            const type = url.substring(url.lastIndexOf('.') + 1).toLowerCase();

            if (type === 'jpg' || type === 'png') {
                name = (quality ? quality + 'k_' : '') + name;
            }

            if (!Pool.exist(name, type)) {
                await Pool.loadOneAsync(url, name, type, retries, retryDelay);
            }

            notifyProgress(name);
        };

        try {
            let currentIndex = 0;
            const limit = Math.max(1, Math.min(concurrency, total));

            let workers = Array.from({ length: limit }, async () => {
                while (currentIndex < total) {
                    const index = currentIndex++;
                    await processItem(urls[index]);
                }
            });

            await Promise.all(workers);
            workers.length = 0;
            workers = null;
        } finally {
            // Exécuté systématiquement à la fin (succès ou erreur)
            Pool.inLoad = false;
            Pool.clearWorkers();
            Pool.onEnd();
        }
    },

    loadOneAsync: async (url, name, type, retries = 2, retryDelay = 500) => {

        Pool.log(Pool.msg);

        for (let attempt = 0; attempt <= retries; attempt++) {
            try {
                switch (type) {
                    case 'glb':
                    case 'gltf':
                        await Pool.load_GLTF(url, name);
                        break;
                    case 'fbx':
                        await Pool.load_FBX(url, name);
                        break;
                    case 'obj':
                        await Pool.load_OBJ(url, name);
                        break;
                    case 'stl':
                        await Pool.load_STL(url, name);
                        break;
                    /*case 'ktx2':
                        await Pool.load_KTX2(url, name);
                        break;*/
                    case 'hdr':
                        await Pool.load_RGBE(url, name);
                        break;
                    case 'exr':
                        await Pool.load_EXR(url, name);
                        break;
                    default:
                        await Pool.load_Generic(url, name, type);
                }
                return;
            } catch (err) {
                if (attempt < retries) {
                    const wait = retryDelay * Math.pow(2, attempt);
                    console.warn(`Retry ${attempt + 1}/${retries} for [${name}] in ${wait}ms...`);
                    await new Promise((r) => setTimeout(r, wait));
                } else {
                    console.error(`Failed to load [${name}] (${url}) after ${retries + 1} attempts:`, err);
                }
            }
        }
    },

    load_GLTF: async (url, name) => {

        const gltf = await Pool.loaderGLTF().loadAsync(url);
        const model = gltf.scene;

        //console.log(gltf, model)

        GlbTool.renameBone( model );

        GlbTool.addAnimation( gltf, model );

        if( name ) Pool.set( name, model, 'object3d' );
        return model;

    },

    load_FBX: async (url, name) => {
        const node = await Pool.loaderFBX().loadAsync(url);
        Pool.set(name, node, 'object3d');
        return node;
    },

    load_OBJ: async (url, name) => {
        const node = await Pool.loaderOBJ().loadAsync(url);
        Pool.set(name, node, 'object3d');
        return node;
    },

    load_STL: async (url, name) => {
        const geometry = await Pool.loaderSTL().loadAsync(url);
        const mesh = new Mesh(geometry);
        Pool.set(name, mesh, 'object3d');
        return mesh;
    },

    /*load_KTX2: async (url, name) => {
        const texture = await Pool.loaderKTX2().loadAsync(url);
        Pool.set(name, texture, 'texture');
        return texture;
    },*/

    load_RGBE: async (url, name) => {
        const texture = await Pool.loaderRGBE().loadAsync(url);
        texture.mapping = EquirectangularReflectionMapping;
        Pool.set(name, texture, 'texture');
        return texture;
    },

    load_EXR: async (url, name) => {
        const texture = await Pool.loaderEXR().loadAsync(url);
        Pool.set(name, texture, 'texture');
        return texture;
    },

    direct_EXR: (data, name) => {
        const parsed = Pool.loaderEXR().parse(data);
        Pool.set(name, parsed, 'texture');
        return parsed;
    },

    load_Generic: async (url, name, type) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        switch (type) {

            case 'jpg':
            case 'png':
            case 'webp': {
                const img = await Pool.loaderIMG().loadAsync(url);
                Pool.set(name, img, 'image');
                break;
            }
            /*case 'jpg':
            case 'png': {
                const blob = await response.blob();
                const img = await new Promise((resolve, reject) => {
                    const el = Pool.createElementNS('img');
                    const objectUrl = URL.createObjectURL(blob);
                    el.onload = () => {
                        URL.revokeObjectURL(objectUrl);
                        resolve(el);
                    };
                    el.onerror = (e) => {
                        URL.revokeObjectURL(objectUrl);
                        reject(e);
                    };
                    el.src = objectUrl;
                });
                Pool.set(name, img, 'image');
                break;
            }*/
            case 'mp3':
            case 'wav':
            case 'ogg': {
                if (!Pool.audioCtx) {
                    const AudioCtx = window.AudioContext || window.webkitAudioContext;
                    Pool.audioCtx = new AudioCtx();
                }
                const arrayBuffer = await response.arrayBuffer();
                const audioBuffer = await Pool.audioCtx.decodeAudioData(arrayBuffer);
                Pool.set(name, audioBuffer, 'sound');
                break;
            }
            case 'hex':
            case 'bin': {
                const arrayBuffer = await response.arrayBuffer();
                const text = await Pool.decompress(arrayBuffer);
                Pool.set(name, text, type);
                break;
            }
            case 'wasm': {
                const arrayBuffer = await response.arrayBuffer();
                Pool.set(name, new Uint8Array(arrayBuffer), type);
                break;
            }
            case 'json': {
                const json = await response.json();
                Pool.set(name, json, type);
                break;
            }
            default: {
                const text = await response.text();
                Pool.set(name, text, type);
            }
        }
    }
};
