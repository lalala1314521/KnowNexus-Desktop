import{c as sa,a_ as la,r as ae,aY as ho,j as k,J as Gs,a$ as zs,n as Ms,u as cr,m as Ws,b0 as Bs,am as Ia,D as Os,B as lt,as as hr,X as on,L as fr,K as Fa,g as gr,aC as Us,q as js,z as At,S as sn,P as Na,v as Ga,d as Ke,R as Hs,b1 as $s,a3 as Vs,E as qs,O as Xs,b2 as Ys,A as Ks,az as za,e as Ma}from"./index-DDPLyalh.js";import{B as ln}from"./Badge-DXvIMNEJ.js";import{G as Zs}from"./EmptyIllustrations-BLbyoISO.js";import{P as Qs,a as Js,b as el}from"./Popover-DCrk9gLN.js";import{C as Wa}from"./Select-LL2qUbVx.js";import{A as Ba}from"./Tabs-CbaRMIng.js";import{T as tl,S as rt}from"./Tooltip-CHRohnva.js";import{u as nl}from"./boardStore-Bb7lU3pS.js";import{m as Cn}from"./motion-VEs46OM3.js";import{L as rl}from"./list-RC4HJpVG.js";import{C as al}from"./crosshair-sRATHTAy.js";import{M as il}from"./maximize-2-aNa9Doru.js";import{E as ol}from"./external-link-CMQJvd5q.js";import"./index-fYVDpPf9.js";import"./index-CqNaaRl2.js";import"./index-BXFwVmsD.js";import"./index-D5Uc477-.js";import"./check-CVa6gTWk.js";import"./boardOverlayUtils-Du6wOeca.js";const fo={name:"pause",size:24,node:[["rect",{x:"14",y:"3",width:"5",height:"18",rx:"1",key:"kaeet6"}],["rect",{x:"5",y:"3",width:"5",height:"18",rx:"1",key:"1wsw3u"}]]};fo.node;const Oa=sa(fo);const go={name:"play",size:24,node:[["path",{d:"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",key:"10ikf1"}]]};go.node;const Ua=sa(go);const po={name:"route",size:24,node:[["path",{d:"M9 5h8.5a1 1 0 010 7h-11a1 1 0 000 7H15",key:"1r1aam"}],["circle",{cx:"18",cy:"19",r:"3",key:"1xt0gg"}],["circle",{cx:"6",cy:"5",r:"3",key:"151irh"}]]};po.node;const sl=sa(po);var kn={exports:{}},ja;function ll(){if(ja)return kn.exports;ja=1;var r=typeof Reflect=="object"?Reflect:null,n=r&&typeof r.apply=="function"?r.apply:function(_,T,w){return Function.prototype.apply.call(_,T,w)},t;r&&typeof r.ownKeys=="function"?t=r.ownKeys:Object.getOwnPropertySymbols?t=function(_){return Object.getOwnPropertyNames(_).concat(Object.getOwnPropertySymbols(_))}:t=function(_){return Object.getOwnPropertyNames(_)};function e(v){console&&console.warn&&console.warn(v)}var a=Number.isNaN||function(_){return _!==_};function i(){i.init.call(this)}kn.exports=i,kn.exports.once=f,i.EventEmitter=i,i.prototype._events=void 0,i.prototype._eventsCount=0,i.prototype._maxListeners=void 0;var s=10;function o(v){if(typeof v!="function")throw new TypeError('The "listener" argument must be of type Function. Received type '+typeof v)}Object.defineProperty(i,"defaultMaxListeners",{enumerable:!0,get:function(){return s},set:function(v){if(typeof v!="number"||v<0||a(v))throw new RangeError('The value of "defaultMaxListeners" is out of range. It must be a non-negative number. Received '+v+".");s=v}}),i.init=function(){(this._events===void 0||this._events===Object.getPrototypeOf(this)._events)&&(this._events=Object.create(null),this._eventsCount=0),this._maxListeners=this._maxListeners||void 0},i.prototype.setMaxListeners=function(_){if(typeof _!="number"||_<0||a(_))throw new RangeError('The value of "n" is out of range. It must be a non-negative number. Received '+_+".");return this._maxListeners=_,this};function l(v){return v._maxListeners===void 0?i.defaultMaxListeners:v._maxListeners}i.prototype.getMaxListeners=function(){return l(this)},i.prototype.emit=function(_){for(var T=[],w=1;w<arguments.length;w++)T.push(arguments[w]);var E=_==="error",C=this._events;if(C!==void 0)E=E&&C.error===void 0;else if(!E)return!1;if(E){var R;if(T.length>0&&(R=T[0]),R instanceof Error)throw R;var G=new Error("Unhandled error."+(R?" ("+R.message+")":""));throw G.context=R,G}var D=C[_];if(D===void 0)return!1;if(typeof D=="function")n(D,this,T);else for(var S=D.length,N=p(D,S),w=0;w<S;++w)n(N[w],this,T);return!0};function u(v,_,T,w){var E,C,R;if(o(T),C=v._events,C===void 0?(C=v._events=Object.create(null),v._eventsCount=0):(C.newListener!==void 0&&(v.emit("newListener",_,T.listener?T.listener:T),C=v._events),R=C[_]),R===void 0)R=C[_]=T,++v._eventsCount;else if(typeof R=="function"?R=C[_]=w?[T,R]:[R,T]:w?R.unshift(T):R.push(T),E=l(v),E>0&&R.length>E&&!R.warned){R.warned=!0;var G=new Error("Possible EventEmitter memory leak detected. "+R.length+" "+String(_)+" listeners added. Use emitter.setMaxListeners() to increase limit");G.name="MaxListenersExceededWarning",G.emitter=v,G.type=_,G.count=R.length,e(G)}return v}i.prototype.addListener=function(_,T){return u(this,_,T,!1)},i.prototype.on=i.prototype.addListener,i.prototype.prependListener=function(_,T){return u(this,_,T,!0)};function d(){if(!this.fired)return this.target.removeListener(this.type,this.wrapFn),this.fired=!0,arguments.length===0?this.listener.call(this.target):this.listener.apply(this.target,arguments)}function c(v,_,T){var w={fired:!1,wrapFn:void 0,target:v,type:_,listener:T},E=d.bind(w);return E.listener=T,w.wrapFn=E,E}i.prototype.once=function(_,T){return o(T),this.on(_,c(this,_,T)),this},i.prototype.prependOnceListener=function(_,T){return o(T),this.prependListener(_,c(this,_,T)),this},i.prototype.removeListener=function(_,T){var w,E,C,R,G;if(o(T),E=this._events,E===void 0)return this;if(w=E[_],w===void 0)return this;if(w===T||w.listener===T)--this._eventsCount===0?this._events=Object.create(null):(delete E[_],E.removeListener&&this.emit("removeListener",_,w.listener||T));else if(typeof w!="function"){for(C=-1,R=w.length-1;R>=0;R--)if(w[R]===T||w[R].listener===T){G=w[R].listener,C=R;break}if(C<0)return this;C===0?w.shift():b(w,C),w.length===1&&(E[_]=w[0]),E.removeListener!==void 0&&this.emit("removeListener",_,G||T)}return this},i.prototype.off=i.prototype.removeListener,i.prototype.removeAllListeners=function(_){var T,w,E;if(w=this._events,w===void 0)return this;if(w.removeListener===void 0)return arguments.length===0?(this._events=Object.create(null),this._eventsCount=0):w[_]!==void 0&&(--this._eventsCount===0?this._events=Object.create(null):delete w[_]),this;if(arguments.length===0){var C=Object.keys(w),R;for(E=0;E<C.length;++E)R=C[E],R!=="removeListener"&&this.removeAllListeners(R);return this.removeAllListeners("removeListener"),this._events=Object.create(null),this._eventsCount=0,this}if(T=w[_],typeof T=="function")this.removeListener(_,T);else if(T!==void 0)for(E=T.length-1;E>=0;E--)this.removeListener(_,T[E]);return this};function h(v,_,T){var w=v._events;if(w===void 0)return[];var E=w[_];return E===void 0?[]:typeof E=="function"?T?[E.listener||E]:[E]:T?m(E):p(E,E.length)}i.prototype.listeners=function(_){return h(this,_,!0)},i.prototype.rawListeners=function(_){return h(this,_,!1)},i.listenerCount=function(v,_){return typeof v.listenerCount=="function"?v.listenerCount(_):g.call(v,_)},i.prototype.listenerCount=g;function g(v){var _=this._events;if(_!==void 0){var T=_[v];if(typeof T=="function")return 1;if(T!==void 0)return T.length}return 0}i.prototype.eventNames=function(){return this._eventsCount>0?t(this._events):[]};function p(v,_){for(var T=new Array(_),w=0;w<_;++w)T[w]=v[w];return T}function b(v,_){for(;_+1<v.length;_++)v[_]=v[_+1];v.pop()}function m(v){for(var _=new Array(v.length),T=0;T<_.length;++T)_[T]=v[T].listener||v[T];return _}function f(v,_){return new Promise(function(T,w){function E(R){v.removeListener(_,C),w(R)}function C(){typeof v.removeListener=="function"&&v.removeListener("error",E),T([].slice.call(arguments))}x(v,_,C,{once:!0}),_!=="error"&&y(v,E,{once:!0})})}function y(v,_,T){typeof v.on=="function"&&x(v,"error",_,T)}function x(v,_,T,w){if(typeof v.on=="function")w.once?v.once(_,T):v.on(_,T);else if(typeof v.addEventListener=="function")v.addEventListener(_,function E(C){w.once&&v.removeEventListener(_,E),T(C)});else throw new TypeError('The "emitter" argument must be of type EventEmitter. Received type '+typeof v)}return kn.exports}var ua=ll();function ul(){const r=arguments[0];for(let n=1,t=arguments.length;n<t;n++)if(arguments[n])for(const e in arguments[n])r[e]=arguments[n][e];return r}let Ie=ul;typeof Object.assign=="function"&&(Ie=Object.assign);function Je(r,n,t,e){const a=r._nodes.get(n);let i=null;return a&&(e==="mixed"?i=a.out&&a.out[t]||a.undirected&&a.undirected[t]:e==="directed"?i=a.out&&a.out[t]:i=a.undirected&&a.undirected[t]),i}function Be(r){return typeof r=="object"&&r!==null}function vo(r){let n;for(n in r)return!1;return!0}function Ze(r,n,t){Object.defineProperty(r,n,{enumerable:!1,configurable:!1,writable:!0,value:t})}function at(r,n,t){const e={enumerable:!0,configurable:!0};typeof t=="function"?e.get=t:(e.value=t,e.writable=!1),Object.defineProperty(r,n,e)}function Ha(r){return!(!Be(r)||r.attributes&&!Array.isArray(r.attributes))}function dl(){let r=Math.floor(Math.random()*256)&255;return()=>r++}function pt(){const r=arguments;let n=null,t=-1;return{[Symbol.iterator](){return this},next(){let e=null;do{if(n===null){if(t++,t>=r.length)return{done:!0};n=r[t][Symbol.iterator]()}if(e=n.next(),e.done){n=null;continue}break}while(!0);return e}}}function Qt(){return{[Symbol.iterator](){return this},next(){return{done:!0}}}}class da extends Error{constructor(n){super(),this.name="GraphError",this.message=n}}class J extends da{constructor(n){super(n),this.name="InvalidArgumentsGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,J.prototype.constructor)}}class X extends da{constructor(n){super(n),this.name="NotFoundGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,X.prototype.constructor)}}class ue extends da{constructor(n){super(n),this.name="UsageGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,ue.prototype.constructor)}}function mo(r,n){this.key=r,this.attributes=n,this.clear()}mo.prototype.clear=function(){this.inDegree=0,this.outDegree=0,this.undirectedDegree=0,this.undirectedLoops=0,this.directedLoops=0,this.in={},this.out={},this.undirected={}};function bo(r,n){this.key=r,this.attributes=n,this.clear()}bo.prototype.clear=function(){this.inDegree=0,this.outDegree=0,this.directedLoops=0,this.in={},this.out={}};function yo(r,n){this.key=r,this.attributes=n,this.clear()}yo.prototype.clear=function(){this.undirectedDegree=0,this.undirectedLoops=0,this.undirected={}};function Jt(r,n,t,e,a){this.key=n,this.attributes=a,this.undirected=r,this.source=t,this.target=e}Jt.prototype.attach=function(){let r="out",n="in";this.undirected&&(r=n="undirected");const t=this.source.key,e=this.target.key;this.source[r][e]=this,!(this.undirected&&t===e)&&(this.target[n][t]=this)};Jt.prototype.attachMulti=function(){let r="out",n="in";const t=this.source.key,e=this.target.key;this.undirected&&(r=n="undirected");const a=this.source[r],i=a[e];if(typeof i>"u"){a[e]=this,this.undirected&&t===e||(this.target[n][t]=this);return}i.previous=this,this.next=i,a[e]=this,this.target[n][t]=this};Jt.prototype.detach=function(){const r=this.source.key,n=this.target.key;let t="out",e="in";this.undirected&&(t=e="undirected"),delete this.source[t][n],delete this.target[e][r]};Jt.prototype.detachMulti=function(){const r=this.source.key,n=this.target.key;let t="out",e="in";this.undirected&&(t=e="undirected"),this.previous===void 0?this.next===void 0?(delete this.source[t][n],delete this.target[e][r]):(this.next.previous=void 0,this.source[t][n]=this.next,this.target[e][r]=this.next):(this.previous.next=this.next,this.next!==void 0&&(this.next.previous=this.previous))};const xo=0,_o=1,cl=2,To=3;function vt(r,n,t,e,a,i,s){let o,l,u,d;if(e=""+e,t===xo){if(o=r._nodes.get(e),!o)throw new X(`Graph.${n}: could not find the "${e}" node in the graph.`);u=a,d=i}else if(t===To){if(a=""+a,l=r._edges.get(a),!l)throw new X(`Graph.${n}: could not find the "${a}" edge in the graph.`);const c=l.source.key,h=l.target.key;if(e===c)o=l.target;else if(e===h)o=l.source;else throw new X(`Graph.${n}: the "${e}" node is not attached to the "${a}" edge (${c}, ${h}).`);u=i,d=s}else{if(l=r._edges.get(e),!l)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`);t===_o?o=l.source:o=l.target,u=a,d=i}return[o,u,d]}function hl(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=vt(this,n,t,e,a,i);return s.attributes[o]}}function fl(r,n,t){r.prototype[n]=function(e,a){const[i]=vt(this,n,t,e,a);return i.attributes}}function gl(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=vt(this,n,t,e,a,i);return s.attributes.hasOwnProperty(o)}}function pl(r,n,t){r.prototype[n]=function(e,a,i,s){const[o,l,u]=vt(this,n,t,e,a,i,s);return o.attributes[l]=u,this.emit("nodeAttributesUpdated",{key:o.key,type:"set",attributes:o.attributes,name:l}),this}}function vl(r,n,t){r.prototype[n]=function(e,a,i,s){const[o,l,u]=vt(this,n,t,e,a,i,s);if(typeof u!="function")throw new J(`Graph.${n}: updater should be a function.`);const d=o.attributes,c=u(d[l]);return d[l]=c,this.emit("nodeAttributesUpdated",{key:o.key,type:"set",attributes:o.attributes,name:l}),this}}function ml(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=vt(this,n,t,e,a,i);return delete s.attributes[o],this.emit("nodeAttributesUpdated",{key:s.key,type:"remove",attributes:s.attributes,name:o}),this}}function bl(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=vt(this,n,t,e,a,i);if(!Be(o))throw new J(`Graph.${n}: provided attributes are not a plain object.`);return s.attributes=o,this.emit("nodeAttributesUpdated",{key:s.key,type:"replace",attributes:s.attributes}),this}}function yl(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=vt(this,n,t,e,a,i);if(!Be(o))throw new J(`Graph.${n}: provided attributes are not a plain object.`);return Ie(s.attributes,o),this.emit("nodeAttributesUpdated",{key:s.key,type:"merge",attributes:s.attributes,data:o}),this}}function xl(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=vt(this,n,t,e,a,i);if(typeof o!="function")throw new J(`Graph.${n}: provided updater is not a function.`);return s.attributes=o(s.attributes),this.emit("nodeAttributesUpdated",{key:s.key,type:"update",attributes:s.attributes}),this}}const _l=[{name:r=>`get${r}Attribute`,attacher:hl},{name:r=>`get${r}Attributes`,attacher:fl},{name:r=>`has${r}Attribute`,attacher:gl},{name:r=>`set${r}Attribute`,attacher:pl},{name:r=>`update${r}Attribute`,attacher:vl},{name:r=>`remove${r}Attribute`,attacher:ml},{name:r=>`replace${r}Attributes`,attacher:bl},{name:r=>`merge${r}Attributes`,attacher:yl},{name:r=>`update${r}Attributes`,attacher:xl}];function Tl(r){_l.forEach(function({name:n,attacher:t}){t(r,n("Node"),xo),t(r,n("Source"),_o),t(r,n("Target"),cl),t(r,n("Opposite"),To)})}function Sl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Je(this,s,o,t),!i)throw new X(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return i.attributes[a]}}function El(r,n,t){r.prototype[n]=function(e){let a;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>1){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const i=""+e,s=""+arguments[1];if(a=Je(this,i,s,t),!a)throw new X(`Graph.${n}: could not find an edge for the given path ("${i}" - "${s}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,a=this._edges.get(e),!a)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return a.attributes}}function wl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Je(this,s,o,t),!i)throw new X(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return i.attributes.hasOwnProperty(a)}}function Al(r,n,t){r.prototype[n]=function(e,a,i){let s;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>3){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const o=""+e,l=""+a;if(a=arguments[2],i=arguments[3],s=Je(this,o,l,t),!s)throw new X(`Graph.${n}: could not find an edge for the given path ("${o}" - "${l}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,s=this._edges.get(e),!s)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return s.attributes[a]=i,this.emit("edgeAttributesUpdated",{key:s.key,type:"set",attributes:s.attributes,name:a}),this}}function Rl(r,n,t){r.prototype[n]=function(e,a,i){let s;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>3){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const o=""+e,l=""+a;if(a=arguments[2],i=arguments[3],s=Je(this,o,l,t),!s)throw new X(`Graph.${n}: could not find an edge for the given path ("${o}" - "${l}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,s=this._edges.get(e),!s)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(typeof i!="function")throw new J(`Graph.${n}: updater should be a function.`);return s.attributes[a]=i(s.attributes[a]),this.emit("edgeAttributesUpdated",{key:s.key,type:"set",attributes:s.attributes,name:a}),this}}function Dl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Je(this,s,o,t),!i)throw new X(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return delete i.attributes[a],this.emit("edgeAttributesUpdated",{key:i.key,type:"remove",attributes:i.attributes,name:a}),this}}function Cl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Je(this,s,o,t),!i)throw new X(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(!Be(a))throw new J(`Graph.${n}: provided attributes are not a plain object.`);return i.attributes=a,this.emit("edgeAttributesUpdated",{key:i.key,type:"replace",attributes:i.attributes}),this}}function kl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Je(this,s,o,t),!i)throw new X(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(!Be(a))throw new J(`Graph.${n}: provided attributes are not a plain object.`);return Ie(i.attributes,a),this.emit("edgeAttributesUpdated",{key:i.key,type:"merge",attributes:i.attributes,data:a}),this}}function Ll(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Je(this,s,o,t),!i)throw new X(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(typeof a!="function")throw new J(`Graph.${n}: provided updater is not a function.`);return i.attributes=a(i.attributes),this.emit("edgeAttributesUpdated",{key:i.key,type:"update",attributes:i.attributes}),this}}const Pl=[{name:r=>`get${r}Attribute`,attacher:Sl},{name:r=>`get${r}Attributes`,attacher:El},{name:r=>`has${r}Attribute`,attacher:wl},{name:r=>`set${r}Attribute`,attacher:Al},{name:r=>`update${r}Attribute`,attacher:Rl},{name:r=>`remove${r}Attribute`,attacher:Dl},{name:r=>`replace${r}Attributes`,attacher:Cl},{name:r=>`merge${r}Attributes`,attacher:kl},{name:r=>`update${r}Attributes`,attacher:Ll}];function Il(r){Pl.forEach(function({name:n,attacher:t}){t(r,n("Edge"),"mixed"),t(r,n("DirectedEdge"),"directed"),t(r,n("UndirectedEdge"),"undirected")})}const Fl=[{name:"edges",type:"mixed"},{name:"inEdges",type:"directed",direction:"in"},{name:"outEdges",type:"directed",direction:"out"},{name:"inboundEdges",type:"mixed",direction:"in"},{name:"outboundEdges",type:"mixed",direction:"out"},{name:"directedEdges",type:"directed"},{name:"undirectedEdges",type:"undirected"}];function Nl(r,n,t,e){let a=!1;for(const i in n){if(i===e)continue;const s=n[i];if(a=t(s.key,s.attributes,s.source.key,s.target.key,s.source.attributes,s.target.attributes,s.undirected),r&&a)return s.key}}function Gl(r,n,t,e){let a,i,s,o=!1;for(const l in n)if(l!==e){a=n[l];do{if(i=a.source,s=a.target,o=t(a.key,a.attributes,i.key,s.key,i.attributes,s.attributes,a.undirected),r&&o)return a.key;a=a.next}while(a!==void 0)}}function pr(r,n){const t=Object.keys(r),e=t.length;let a,i=0;return{[Symbol.iterator](){return this},next(){do if(a)a=a.next;else{if(i>=e)return{done:!0};const s=t[i++];if(s===n){a=void 0;continue}a=r[s]}while(!a);return{done:!1,value:{edge:a.key,attributes:a.attributes,source:a.source.key,target:a.target.key,sourceAttributes:a.source.attributes,targetAttributes:a.target.attributes,undirected:a.undirected}}}}}function zl(r,n,t,e){const a=n[t];if(!a)return;const i=a.source,s=a.target;if(e(a.key,a.attributes,i.key,s.key,i.attributes,s.attributes,a.undirected)&&r)return a.key}function Ml(r,n,t,e){let a=n[t];if(!a)return;let i=!1;do{if(i=e(a.key,a.attributes,a.source.key,a.target.key,a.source.attributes,a.target.attributes,a.undirected),r&&i)return a.key;a=a.next}while(a!==void 0)}function vr(r,n){let t=r[n];if(t.next!==void 0)return{[Symbol.iterator](){return this},next(){if(!t)return{done:!0};const a={edge:t.key,attributes:t.attributes,source:t.source.key,target:t.target.key,sourceAttributes:t.source.attributes,targetAttributes:t.target.attributes,undirected:t.undirected};return t=t.next,{done:!1,value:a}}};let e=!1;return{[Symbol.iterator](){return this},next(){return e===!0?{done:!0}:(e=!0,{done:!1,value:{edge:t.key,attributes:t.attributes,source:t.source.key,target:t.target.key,sourceAttributes:t.source.attributes,targetAttributes:t.target.attributes,undirected:t.undirected}})}}}function Wl(r,n){if(r.size===0)return[];if(n==="mixed"||n===r.type)return Array.from(r._edges.keys());const t=n==="undirected"?r.undirectedSize:r.directedSize,e=new Array(t),a=n==="undirected",i=r._edges.values();let s=0,o,l;for(;o=i.next(),o.done!==!0;)l=o.value,l.undirected===a&&(e[s++]=l.key);return e}function So(r,n,t,e){if(n.size===0)return;const a=t!=="mixed"&&t!==n.type,i=t==="undirected";let s,o,l=!1;const u=n._edges.values();for(;s=u.next(),s.done!==!0;){if(o=s.value,a&&o.undirected!==i)continue;const{key:d,attributes:c,source:h,target:g}=o;if(l=e(d,c,h.key,g.key,h.attributes,g.attributes,o.undirected),r&&l)return d}}function Bl(r,n){if(r.size===0)return Qt();const t=n!=="mixed"&&n!==r.type,e=n==="undirected",a=r._edges.values();return{[Symbol.iterator](){return this},next(){let i,s;for(;;){if(i=a.next(),i.done)return i;if(s=i.value,!(t&&s.undirected!==e))break}return{value:{edge:s.key,attributes:s.attributes,source:s.source.key,target:s.target.key,sourceAttributes:s.source.attributes,targetAttributes:s.target.attributes,undirected:s.undirected},done:!1}}}}function ca(r,n,t,e,a,i){const s=n?Gl:Nl;let o;if(t!=="undirected"&&(e!=="out"&&(o=s(r,a.in,i),r&&o)||e!=="in"&&(o=s(r,a.out,i,e?void 0:a.key),r&&o))||t!=="directed"&&(o=s(r,a.undirected,i),r&&o))return o}function Ol(r,n,t,e){const a=[];return ca(!1,r,n,t,e,function(i){a.push(i)}),a}function Ul(r,n,t){let e=Qt();return r!=="undirected"&&(n!=="out"&&typeof t.in<"u"&&(e=pt(e,pr(t.in))),n!=="in"&&typeof t.out<"u"&&(e=pt(e,pr(t.out,n?void 0:t.key)))),r!=="directed"&&typeof t.undirected<"u"&&(e=pt(e,pr(t.undirected))),e}function ha(r,n,t,e,a,i,s){const o=t?Ml:zl;let l;if(n!=="undirected"&&(typeof a.in<"u"&&e!=="out"&&(l=o(r,a.in,i,s),r&&l)||typeof a.out<"u"&&e!=="in"&&(e||a.key!==i)&&(l=o(r,a.out,i,s),r&&l))||n!=="directed"&&typeof a.undirected<"u"&&(l=o(r,a.undirected,i,s),r&&l))return l}function jl(r,n,t,e,a){const i=[];return ha(!1,r,n,t,e,a,function(s){i.push(s)}),i}function Hl(r,n,t,e){let a=Qt();return r!=="undirected"&&(typeof t.in<"u"&&n!=="out"&&e in t.in&&(a=pt(a,vr(t.in,e))),typeof t.out<"u"&&n!=="in"&&e in t.out&&(n||t.key!==e)&&(a=pt(a,vr(t.out,e)))),r!=="directed"&&typeof t.undirected<"u"&&e in t.undirected&&(a=pt(a,vr(t.undirected,e))),a}function $l(r,n){const{name:t,type:e,direction:a}=n;r.prototype[t]=function(i,s){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return[];if(!arguments.length)return Wl(this,e);if(arguments.length===1){i=""+i;const o=this._nodes.get(i);if(typeof o>"u")throw new X(`Graph.${t}: could not find the "${i}" node in the graph.`);return Ol(this.multi,e==="mixed"?this.type:e,a,o)}if(arguments.length===2){i=""+i,s=""+s;const o=this._nodes.get(i);if(!o)throw new X(`Graph.${t}:  could not find the "${i}" source node in the graph.`);if(!this._nodes.has(s))throw new X(`Graph.${t}:  could not find the "${s}" target node in the graph.`);return jl(e,this.multi,a,o,s)}throw new J(`Graph.${t}: too many arguments (expecting 0, 1 or 2 and got ${arguments.length}).`)}}function Vl(r,n){const{name:t,type:e,direction:a}=n,i="forEach"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(u,d,c){if(!(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)){if(arguments.length===1)return c=u,So(!1,this,e,c);if(arguments.length===2){u=""+u,c=d;const h=this._nodes.get(u);if(typeof h>"u")throw new X(`Graph.${i}: could not find the "${u}" node in the graph.`);return ca(!1,this.multi,e==="mixed"?this.type:e,a,h,c)}if(arguments.length===3){u=""+u,d=""+d;const h=this._nodes.get(u);if(!h)throw new X(`Graph.${i}:  could not find the "${u}" source node in the graph.`);if(!this._nodes.has(d))throw new X(`Graph.${i}:  could not find the "${d}" target node in the graph.`);return ha(!1,e,this.multi,a,h,d,c)}throw new J(`Graph.${i}: too many arguments (expecting 1, 2 or 3 and got ${arguments.length}).`)}};const s="map"+t[0].toUpperCase()+t.slice(1);r.prototype[s]=function(){const u=Array.prototype.slice.call(arguments),d=u.pop();let c;if(u.length===0){let h=0;e!=="directed"&&(h+=this.undirectedSize),e!=="undirected"&&(h+=this.directedSize),c=new Array(h);let g=0;u.push((p,b,m,f,y,x,v)=>{c[g++]=d(p,b,m,f,y,x,v)})}else c=[],u.push((h,g,p,b,m,f,y)=>{c.push(d(h,g,p,b,m,f,y))});return this[i].apply(this,u),c};const o="filter"+t[0].toUpperCase()+t.slice(1);r.prototype[o]=function(){const u=Array.prototype.slice.call(arguments),d=u.pop(),c=[];return u.push((h,g,p,b,m,f,y)=>{d(h,g,p,b,m,f,y)&&c.push(h)}),this[i].apply(this,u),c};const l="reduce"+t[0].toUpperCase()+t.slice(1);r.prototype[l]=function(){let u=Array.prototype.slice.call(arguments);if(u.length<2||u.length>4)throw new J(`Graph.${l}: invalid number of arguments (expecting 2, 3 or 4 and got ${u.length}).`);if(typeof u[u.length-1]=="function"&&typeof u[u.length-2]!="function")throw new J(`Graph.${l}: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.`);let d,c;u.length===2?(d=u[0],c=u[1],u=[]):u.length===3?(d=u[1],c=u[2],u=[u[0]]):u.length===4&&(d=u[2],c=u[3],u=[u[0],u[1]]);let h=c;return u.push((g,p,b,m,f,y,x)=>{h=d(h,g,p,b,m,f,y,x)}),this[i].apply(this,u),h}}function ql(r,n){const{name:t,type:e,direction:a}=n,i="find"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(l,u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return!1;if(arguments.length===1)return d=l,So(!0,this,e,d);if(arguments.length===2){l=""+l,d=u;const c=this._nodes.get(l);if(typeof c>"u")throw new X(`Graph.${i}: could not find the "${l}" node in the graph.`);return ca(!0,this.multi,e==="mixed"?this.type:e,a,c,d)}if(arguments.length===3){l=""+l,u=""+u;const c=this._nodes.get(l);if(!c)throw new X(`Graph.${i}:  could not find the "${l}" source node in the graph.`);if(!this._nodes.has(u))throw new X(`Graph.${i}:  could not find the "${u}" target node in the graph.`);return ha(!0,e,this.multi,a,c,u,d)}throw new J(`Graph.${i}: too many arguments (expecting 1, 2 or 3 and got ${arguments.length}).`)};const s="some"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[s]=function(){const l=Array.prototype.slice.call(arguments),u=l.pop();return l.push((c,h,g,p,b,m,f)=>u(c,h,g,p,b,m,f)),!!this[i].apply(this,l)};const o="every"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[o]=function(){const l=Array.prototype.slice.call(arguments),u=l.pop();return l.push((c,h,g,p,b,m,f)=>!u(c,h,g,p,b,m,f)),!this[i].apply(this,l)}}function Xl(r,n){const{name:t,type:e,direction:a}=n,i=t.slice(0,-1)+"Entries";r.prototype[i]=function(s,o){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return Qt();if(!arguments.length)return Bl(this,e);if(arguments.length===1){s=""+s;const l=this._nodes.get(s);if(!l)throw new X(`Graph.${i}: could not find the "${s}" node in the graph.`);return Ul(e,a,l)}if(arguments.length===2){s=""+s,o=""+o;const l=this._nodes.get(s);if(!l)throw new X(`Graph.${i}:  could not find the "${s}" source node in the graph.`);if(!this._nodes.has(o))throw new X(`Graph.${i}:  could not find the "${o}" target node in the graph.`);return Hl(e,a,l,o)}throw new J(`Graph.${i}: too many arguments (expecting 0, 1 or 2 and got ${arguments.length}).`)}}function Yl(r){Fl.forEach(n=>{$l(r,n),Vl(r,n),ql(r,n),Xl(r,n)})}const Kl=[{name:"neighbors",type:"mixed"},{name:"inNeighbors",type:"directed",direction:"in"},{name:"outNeighbors",type:"directed",direction:"out"},{name:"inboundNeighbors",type:"mixed",direction:"in"},{name:"outboundNeighbors",type:"mixed",direction:"out"},{name:"directedNeighbors",type:"directed"},{name:"undirectedNeighbors",type:"undirected"}];function nr(){this.A=null,this.B=null}nr.prototype.wrap=function(r){this.A===null?this.A=r:this.B===null&&(this.B=r)};nr.prototype.has=function(r){return this.A!==null&&r in this.A||this.B!==null&&r in this.B};function un(r,n,t,e,a){for(const i in e){const s=e[i],o=s.source,l=s.target,u=o===t?l:o;if(n&&n.has(u.key))continue;const d=a(u.key,u.attributes);if(r&&d)return u.key}}function fa(r,n,t,e,a){if(n!=="mixed"){if(n==="undirected")return un(r,null,e,e.undirected,a);if(typeof t=="string")return un(r,null,e,e[t],a)}const i=new nr;let s;if(n!=="undirected"){if(t!=="out"){if(s=un(r,null,e,e.in,a),r&&s)return s;i.wrap(e.in)}if(t!=="in"){if(s=un(r,i,e,e.out,a),r&&s)return s;i.wrap(e.out)}}if(n!=="directed"&&(s=un(r,i,e,e.undirected,a),r&&s))return s}function Zl(r,n,t){if(r!=="mixed"){if(r==="undirected")return Object.keys(t.undirected);if(typeof n=="string")return Object.keys(t[n])}const e=[];return fa(!1,r,n,t,function(a){e.push(a)}),e}function dn(r,n,t){const e=Object.keys(t),a=e.length;let i=0;return{[Symbol.iterator](){return this},next(){let s=null;do{if(i>=a)return r&&r.wrap(t),{done:!0};const o=t[e[i++]],l=o.source,u=o.target;if(s=l===n?u:l,r&&r.has(s.key)){s=null;continue}}while(s===null);return{done:!1,value:{neighbor:s.key,attributes:s.attributes}}}}}function Ql(r,n,t){if(r!=="mixed"){if(r==="undirected")return dn(null,t,t.undirected);if(typeof n=="string")return dn(null,t,t[n])}let e=Qt();const a=new nr;return r!=="undirected"&&(n!=="out"&&(e=pt(e,dn(a,t,t.in))),n!=="in"&&(e=pt(e,dn(a,t,t.out)))),r!=="directed"&&(e=pt(e,dn(a,t,t.undirected))),e}function Jl(r,n){const{name:t,type:e,direction:a}=n;r.prototype[t]=function(i){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return[];i=""+i;const s=this._nodes.get(i);if(typeof s>"u")throw new X(`Graph.${t}: could not find the "${i}" node in the graph.`);return Zl(e==="mixed"?this.type:e,a,s)}}function eu(r,n){const{name:t,type:e,direction:a}=n,i="forEach"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return;u=""+u;const c=this._nodes.get(u);if(typeof c>"u")throw new X(`Graph.${i}: could not find the "${u}" node in the graph.`);fa(!1,e==="mixed"?this.type:e,a,c,d)};const s="map"+t[0].toUpperCase()+t.slice(1);r.prototype[s]=function(u,d){const c=[];return this[i](u,(h,g)=>{c.push(d(h,g))}),c};const o="filter"+t[0].toUpperCase()+t.slice(1);r.prototype[o]=function(u,d){const c=[];return this[i](u,(h,g)=>{d(h,g)&&c.push(h)}),c};const l="reduce"+t[0].toUpperCase()+t.slice(1);r.prototype[l]=function(u,d,c){if(arguments.length<3)throw new J(`Graph.${l}: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.`);let h=c;return this[i](u,(g,p)=>{h=d(h,g,p)}),h}}function tu(r,n){const{name:t,type:e,direction:a}=n,i=t[0].toUpperCase()+t.slice(1,-1),s="find"+i;r.prototype[s]=function(u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return;u=""+u;const c=this._nodes.get(u);if(typeof c>"u")throw new X(`Graph.${s}: could not find the "${u}" node in the graph.`);return fa(!0,e==="mixed"?this.type:e,a,c,d)};const o="some"+i;r.prototype[o]=function(u,d){return!!this[s](u,d)};const l="every"+i;r.prototype[l]=function(u,d){return!this[s](u,(h,g)=>!d(h,g))}}function nu(r,n){const{name:t,type:e,direction:a}=n,i=t.slice(0,-1)+"Entries";r.prototype[i]=function(s){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return Qt();s=""+s;const o=this._nodes.get(s);if(typeof o>"u")throw new X(`Graph.${i}: could not find the "${s}" node in the graph.`);return Ql(e==="mixed"?this.type:e,a,o)}}function ru(r){Kl.forEach(n=>{Jl(r,n),eu(r,n),tu(r,n),nu(r,n)})}function Ln(r,n,t,e,a){const i=e._nodes.values(),s=e.type;let o,l,u,d,c,h;for(;o=i.next(),o.done!==!0;){let g=!1;if(l=o.value,s!=="undirected"){d=l.out;for(u in d){c=d[u];do h=c.target,g=!0,a(l.key,h.key,l.attributes,h.attributes,c.key,c.attributes,c.undirected),c=c.next;while(c)}}if(s!=="directed"){d=l.undirected;for(u in d)if(!(n&&l.key>u)){c=d[u];do h=c.target,h.key!==u&&(h=c.source),g=!0,a(l.key,h.key,l.attributes,h.attributes,c.key,c.attributes,c.undirected),c=c.next;while(c)}}t&&!g&&a(l.key,null,l.attributes,null,null,null,null)}}function au(r,n){const t={key:r};return vo(n.attributes)||(t.attributes=Ie({},n.attributes)),t}function iu(r,n,t){const e={key:n,source:t.source.key,target:t.target.key};return vo(t.attributes)||(e.attributes=Ie({},t.attributes)),r==="mixed"&&t.undirected&&(e.undirected=!0),e}function ou(r){if(!Be(r))throw new J('Graph.import: invalid serialized node. A serialized node should be a plain object with at least a "key" property.');if(!("key"in r))throw new J("Graph.import: serialized node is missing its key.");if("attributes"in r&&(!Be(r.attributes)||r.attributes===null))throw new J("Graph.import: invalid attributes. Attributes should be a plain object, null or omitted.")}function su(r){if(!Be(r))throw new J('Graph.import: invalid serialized edge. A serialized edge should be a plain object with at least a "source" & "target" property.');if(!("source"in r))throw new J("Graph.import: serialized edge is missing its source.");if(!("target"in r))throw new J("Graph.import: serialized edge is missing its target.");if("attributes"in r&&(!Be(r.attributes)||r.attributes===null))throw new J("Graph.import: invalid attributes. Attributes should be a plain object, null or omitted.");if("undirected"in r&&typeof r.undirected!="boolean")throw new J("Graph.import: invalid undirectedness information. Undirected should be boolean or omitted.")}const lu=dl(),uu=new Set(["directed","undirected","mixed"]),$a=new Set(["domain","_events","_eventsCount","_maxListeners"]),du=[{name:r=>`${r}Edge`,generateKey:!0},{name:r=>`${r}DirectedEdge`,generateKey:!0,type:"directed"},{name:r=>`${r}UndirectedEdge`,generateKey:!0,type:"undirected"},{name:r=>`${r}EdgeWithKey`},{name:r=>`${r}DirectedEdgeWithKey`,type:"directed"},{name:r=>`${r}UndirectedEdgeWithKey`,type:"undirected"}],cu={allowSelfLoops:!0,multi:!1,type:"mixed"};function hu(r,n,t){if(t&&!Be(t))throw new J(`Graph.addNode: invalid attributes. Expecting an object but got "${t}"`);if(n=""+n,t=t||{},r._nodes.has(n))throw new ue(`Graph.addNode: the "${n}" node already exist in the graph.`);const e=new r.NodeDataClass(n,t);return r._nodes.set(n,e),r.emit("nodeAdded",{key:n,attributes:t}),e}function Va(r,n,t){const e=new r.NodeDataClass(n,t);return r._nodes.set(n,e),r.emit("nodeAdded",{key:n,attributes:t}),e}function Eo(r,n,t,e,a,i,s,o){if(!e&&r.type==="undirected")throw new ue(`Graph.${n}: you cannot add a directed edge to an undirected graph. Use the #.addEdge or #.addUndirectedEdge instead.`);if(e&&r.type==="directed")throw new ue(`Graph.${n}: you cannot add an undirected edge to a directed graph. Use the #.addEdge or #.addDirectedEdge instead.`);if(o&&!Be(o))throw new J(`Graph.${n}: invalid attributes. Expecting an object but got "${o}"`);if(i=""+i,s=""+s,o=o||{},!r.allowSelfLoops&&i===s)throw new ue(`Graph.${n}: source & target are the same ("${i}"), thus creating a loop explicitly forbidden by this graph 'allowSelfLoops' option set to false.`);const l=r._nodes.get(i),u=r._nodes.get(s);if(!l)throw new X(`Graph.${n}: source node "${i}" not found.`);if(!u)throw new X(`Graph.${n}: target node "${s}" not found.`);const d={key:null,undirected:e,source:i,target:s,attributes:o};if(t)a=r._edgeKeyGenerator();else if(a=""+a,r._edges.has(a))throw new ue(`Graph.${n}: the "${a}" edge already exists in the graph.`);if(!r.multi&&(e?typeof l.undirected[s]<"u":typeof l.out[s]<"u"))throw new ue(`Graph.${n}: an edge linking "${i}" to "${s}" already exists. If you really want to add multiple edges linking those nodes, you should create a multi graph by using the 'multi' option.`);const c=new Jt(e,a,l,u,o);r._edges.set(a,c);const h=i===s;return e?(l.undirectedDegree++,u.undirectedDegree++,h&&(l.undirectedLoops++,r._undirectedSelfLoopCount++)):(l.outDegree++,u.inDegree++,h&&(l.directedLoops++,r._directedSelfLoopCount++)),r.multi?c.attachMulti():c.attach(),e?r._undirectedSize++:r._directedSize++,d.key=a,r.emit("edgeAdded",d),a}function fu(r,n,t,e,a,i,s,o,l){if(!e&&r.type==="undirected")throw new ue(`Graph.${n}: you cannot merge/update a directed edge to an undirected graph. Use the #.mergeEdge/#.updateEdge or #.addUndirectedEdge instead.`);if(e&&r.type==="directed")throw new ue(`Graph.${n}: you cannot merge/update an undirected edge to a directed graph. Use the #.mergeEdge/#.updateEdge or #.addDirectedEdge instead.`);if(o){if(l){if(typeof o!="function")throw new J(`Graph.${n}: invalid updater function. Expecting a function but got "${o}"`)}else if(!Be(o))throw new J(`Graph.${n}: invalid attributes. Expecting an object but got "${o}"`)}i=""+i,s=""+s;let u;if(l&&(u=o,o=void 0),!r.allowSelfLoops&&i===s)throw new ue(`Graph.${n}: source & target are the same ("${i}"), thus creating a loop explicitly forbidden by this graph 'allowSelfLoops' option set to false.`);let d=r._nodes.get(i),c=r._nodes.get(s),h,g;if(!t&&(h=r._edges.get(a),h)){if((h.source.key!==i||h.target.key!==s)&&(!e||h.source.key!==s||h.target.key!==i))throw new ue(`Graph.${n}: inconsistency detected when attempting to merge the "${a}" edge with "${i}" source & "${s}" target vs. ("${h.source.key}", "${h.target.key}").`);g=h}if(!g&&!r.multi&&d&&(g=e?d.undirected[s]:d.out[s]),g){const y=[g.key,!1,!1,!1];if(l?!u:!o)return y;if(l){const x=g.attributes;g.attributes=u(x),r.emit("edgeAttributesUpdated",{type:"replace",key:g.key,attributes:g.attributes})}else Ie(g.attributes,o),r.emit("edgeAttributesUpdated",{type:"merge",key:g.key,attributes:g.attributes,data:o});return y}o=o||{},l&&u&&(o=u(o));const p={key:null,undirected:e,source:i,target:s,attributes:o};if(t)a=r._edgeKeyGenerator();else if(a=""+a,r._edges.has(a))throw new ue(`Graph.${n}: the "${a}" edge already exists in the graph.`);let b=!1,m=!1;d||(d=Va(r,i,{}),b=!0,i===s&&(c=d,m=!0)),c||(c=Va(r,s,{}),m=!0),h=new Jt(e,a,d,c,o),r._edges.set(a,h);const f=i===s;return e?(d.undirectedDegree++,c.undirectedDegree++,f&&(d.undirectedLoops++,r._undirectedSelfLoopCount++)):(d.outDegree++,c.inDegree++,f&&(d.directedLoops++,r._directedSelfLoopCount++)),r.multi?h.attachMulti():h.attach(),e?r._undirectedSize++:r._directedSize++,p.key=a,r.emit("edgeAdded",p),[a,!0,b,m]}function Bt(r,n){r._edges.delete(n.key);const{source:t,target:e,attributes:a}=n,i=n.undirected,s=t===e;i?(t.undirectedDegree--,e.undirectedDegree--,s&&(t.undirectedLoops--,r._undirectedSelfLoopCount--)):(t.outDegree--,e.inDegree--,s&&(t.directedLoops--,r._directedSelfLoopCount--)),r.multi?n.detachMulti():n.detach(),i?r._undirectedSize--:r._directedSize--,r.emit("edgeDropped",{key:n.key,attributes:a,source:t.key,target:e.key,undirected:i})}class Te extends ua.EventEmitter{constructor(n){if(super(),n=Ie({},cu,n),typeof n.multi!="boolean")throw new J(`Graph.constructor: invalid 'multi' option. Expecting a boolean but got "${n.multi}".`);if(!uu.has(n.type))throw new J(`Graph.constructor: invalid 'type' option. Should be one of "mixed", "directed" or "undirected" but got "${n.type}".`);if(typeof n.allowSelfLoops!="boolean")throw new J(`Graph.constructor: invalid 'allowSelfLoops' option. Expecting a boolean but got "${n.allowSelfLoops}".`);const t=n.type==="mixed"?mo:n.type==="directed"?bo:yo;Ze(this,"NodeDataClass",t);const e="geid_"+lu()+"_";let a=0;const i=()=>{let s;do s=e+a++;while(this._edges.has(s));return s};Ze(this,"_attributes",{}),Ze(this,"_nodes",new Map),Ze(this,"_edges",new Map),Ze(this,"_directedSize",0),Ze(this,"_undirectedSize",0),Ze(this,"_directedSelfLoopCount",0),Ze(this,"_undirectedSelfLoopCount",0),Ze(this,"_edgeKeyGenerator",i),Ze(this,"_options",n),$a.forEach(s=>Ze(this,s,this[s])),at(this,"order",()=>this._nodes.size),at(this,"size",()=>this._edges.size),at(this,"directedSize",()=>this._directedSize),at(this,"undirectedSize",()=>this._undirectedSize),at(this,"selfLoopCount",()=>this._directedSelfLoopCount+this._undirectedSelfLoopCount),at(this,"directedSelfLoopCount",()=>this._directedSelfLoopCount),at(this,"undirectedSelfLoopCount",()=>this._undirectedSelfLoopCount),at(this,"multi",this._options.multi),at(this,"type",this._options.type),at(this,"allowSelfLoops",this._options.allowSelfLoops),at(this,"implementation",()=>"graphology")}_resetInstanceCounters(){this._directedSize=0,this._undirectedSize=0,this._directedSelfLoopCount=0,this._undirectedSelfLoopCount=0}hasNode(n){return this._nodes.has(""+n)}hasDirectedEdge(n,t){if(this.type==="undirected")return!1;if(arguments.length===1){const e=""+n,a=this._edges.get(e);return!!a&&!a.undirected}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?e.out.hasOwnProperty(t):!1}throw new J(`Graph.hasDirectedEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}hasUndirectedEdge(n,t){if(this.type==="directed")return!1;if(arguments.length===1){const e=""+n,a=this._edges.get(e);return!!a&&a.undirected}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?e.undirected.hasOwnProperty(t):!1}throw new J(`Graph.hasDirectedEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}hasEdge(n,t){if(arguments.length===1){const e=""+n;return this._edges.has(e)}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?typeof e.out<"u"&&e.out.hasOwnProperty(t)||typeof e.undirected<"u"&&e.undirected.hasOwnProperty(t):!1}throw new J(`Graph.hasEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}directedEdge(n,t){if(this.type==="undirected")return;if(n=""+n,t=""+t,this.multi)throw new ue("Graph.directedEdge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.directedEdges instead.");const e=this._nodes.get(n);if(!e)throw new X(`Graph.directedEdge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new X(`Graph.directedEdge: could not find the "${t}" target node in the graph.`);const a=e.out&&e.out[t]||void 0;if(a)return a.key}undirectedEdge(n,t){if(this.type==="directed")return;if(n=""+n,t=""+t,this.multi)throw new ue("Graph.undirectedEdge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.undirectedEdges instead.");const e=this._nodes.get(n);if(!e)throw new X(`Graph.undirectedEdge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new X(`Graph.undirectedEdge: could not find the "${t}" target node in the graph.`);const a=e.undirected&&e.undirected[t]||void 0;if(a)return a.key}edge(n,t){if(this.multi)throw new ue("Graph.edge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.edges instead.");n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.edge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new X(`Graph.edge: could not find the "${t}" target node in the graph.`);const a=e.out&&e.out[t]||e.undirected&&e.undirected[t]||void 0;if(a)return a.key}areDirectedNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areDirectedNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.in||t in e.out}areOutNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areOutNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.out}areInNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areInNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.in}areUndirectedNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areUndirectedNeighbors: could not find the "${n}" node in the graph.`);return this.type==="directed"?!1:t in e.undirected}areNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&(t in e.in||t in e.out)||this.type!=="directed"&&t in e.undirected}areInboundNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areInboundNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&t in e.in||this.type!=="directed"&&t in e.undirected}areOutboundNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areOutboundNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&t in e.out||this.type!=="directed"&&t in e.undirected}inDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.inDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree}outDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.outDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.outDegree}directedDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.directedDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree+t.outDegree}undirectedDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.undirectedDegree: could not find the "${n}" node in the graph.`);return this.type==="directed"?0:t.undirectedDegree}inboundDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.inboundDegree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.inDegree),e}outboundDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.outboundDegree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.outDegree),e}degree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.degree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.inDegree+t.outDegree),e}inDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.inDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree-t.directedLoops}outDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.outDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.outDegree-t.directedLoops}directedDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.directedDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree+t.outDegree-t.directedLoops*2}undirectedDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.undirectedDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="directed"?0:t.undirectedDegree-t.undirectedLoops*2}inboundDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.inboundDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.inDegree,a+=t.directedLoops),e-a}outboundDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.outboundDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.outDegree,a+=t.directedLoops),e-a}degreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.degreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.inDegree+t.outDegree,a+=t.directedLoops*2),e-a}source(n){n=""+n;const t=this._edges.get(n);if(!t)throw new X(`Graph.source: could not find the "${n}" edge in the graph.`);return t.source.key}target(n){n=""+n;const t=this._edges.get(n);if(!t)throw new X(`Graph.target: could not find the "${n}" edge in the graph.`);return t.target.key}extremities(n){n=""+n;const t=this._edges.get(n);if(!t)throw new X(`Graph.extremities: could not find the "${n}" edge in the graph.`);return[t.source.key,t.target.key]}opposite(n,t){n=""+n,t=""+t;const e=this._edges.get(t);if(!e)throw new X(`Graph.opposite: could not find the "${t}" edge in the graph.`);const a=e.source.key,i=e.target.key;if(n===a)return i;if(n===i)return a;throw new X(`Graph.opposite: the "${n}" node is not attached to the "${t}" edge (${a}, ${i}).`)}hasExtremity(n,t){n=""+n,t=""+t;const e=this._edges.get(n);if(!e)throw new X(`Graph.hasExtremity: could not find the "${n}" edge in the graph.`);return e.source.key===t||e.target.key===t}isUndirected(n){n=""+n;const t=this._edges.get(n);if(!t)throw new X(`Graph.isUndirected: could not find the "${n}" edge in the graph.`);return t.undirected}isDirected(n){n=""+n;const t=this._edges.get(n);if(!t)throw new X(`Graph.isDirected: could not find the "${n}" edge in the graph.`);return!t.undirected}isSelfLoop(n){n=""+n;const t=this._edges.get(n);if(!t)throw new X(`Graph.isSelfLoop: could not find the "${n}" edge in the graph.`);return t.source===t.target}addNode(n,t){return hu(this,n,t).key}mergeNode(n,t){if(t&&!Be(t))throw new J(`Graph.mergeNode: invalid attributes. Expecting an object but got "${t}"`);n=""+n,t=t||{};let e=this._nodes.get(n);return e?(t&&(Ie(e.attributes,t),this.emit("nodeAttributesUpdated",{type:"merge",key:n,attributes:e.attributes,data:t})),[n,!1]):(e=new this.NodeDataClass(n,t),this._nodes.set(n,e),this.emit("nodeAdded",{key:n,attributes:t}),[n,!0])}updateNode(n,t){if(t&&typeof t!="function")throw new J(`Graph.updateNode: invalid updater function. Expecting a function but got "${t}"`);n=""+n;let e=this._nodes.get(n);if(e){if(t){const i=e.attributes;e.attributes=t(i),this.emit("nodeAttributesUpdated",{type:"replace",key:n,attributes:e.attributes})}return[n,!1]}const a=t?t({}):{};return e=new this.NodeDataClass(n,a),this._nodes.set(n,e),this.emit("nodeAdded",{key:n,attributes:a}),[n,!0]}dropNode(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.dropNode: could not find the "${n}" node in the graph.`);let e;if(this.type!=="undirected"){for(const a in t.out){e=t.out[a];do Bt(this,e),e=e.next;while(e)}for(const a in t.in){e=t.in[a];do Bt(this,e),e=e.next;while(e)}}if(this.type!=="directed")for(const a in t.undirected){e=t.undirected[a];do Bt(this,e),e=e.next;while(e)}this._nodes.delete(n),this.emit("nodeDropped",{key:n,attributes:t.attributes})}dropEdge(n){let t;if(arguments.length>1){const e=""+arguments[0],a=""+arguments[1];if(t=Je(this,e,a,this.type),!t)throw new X(`Graph.dropEdge: could not find the "${e}" -> "${a}" edge in the graph.`)}else if(n=""+n,t=this._edges.get(n),!t)throw new X(`Graph.dropEdge: could not find the "${n}" edge in the graph.`);return Bt(this,t),this}dropDirectedEdge(n,t){if(arguments.length<2)throw new ue("Graph.dropDirectedEdge: it does not make sense to try and drop a directed edge by key. What if the edge with this key is undirected? Use #.dropEdge for this purpose instead.");if(this.multi)throw new ue("Graph.dropDirectedEdge: cannot use a {source,target} combo when dropping an edge in a MultiGraph since we cannot infer the one you want to delete as there could be multiple ones.");n=""+n,t=""+t;const e=Je(this,n,t,"directed");if(!e)throw new X(`Graph.dropDirectedEdge: could not find a "${n}" -> "${t}" edge in the graph.`);return Bt(this,e),this}dropUndirectedEdge(n,t){if(arguments.length<2)throw new ue("Graph.dropUndirectedEdge: it does not make sense to drop a directed edge by key. What if the edge with this key is undirected? Use #.dropEdge for this purpose instead.");if(this.multi)throw new ue("Graph.dropUndirectedEdge: cannot use a {source,target} combo when dropping an edge in a MultiGraph since we cannot infer the one you want to delete as there could be multiple ones.");const e=Je(this,n,t,"undirected");if(!e)throw new X(`Graph.dropUndirectedEdge: could not find a "${n}" -> "${t}" edge in the graph.`);return Bt(this,e),this}clear(){this._edges.clear(),this._nodes.clear(),this._resetInstanceCounters(),this.emit("cleared")}clearEdges(){const n=this._nodes.values();let t;for(;t=n.next(),t.done!==!0;)t.value.clear();this._edges.clear(),this._resetInstanceCounters(),this.emit("edgesCleared")}getAttribute(n){return this._attributes[n]}getAttributes(){return this._attributes}hasAttribute(n){return this._attributes.hasOwnProperty(n)}setAttribute(n,t){return this._attributes[n]=t,this.emit("attributesUpdated",{type:"set",attributes:this._attributes,name:n}),this}updateAttribute(n,t){if(typeof t!="function")throw new J("Graph.updateAttribute: updater should be a function.");const e=this._attributes[n];return this._attributes[n]=t(e),this.emit("attributesUpdated",{type:"set",attributes:this._attributes,name:n}),this}removeAttribute(n){return delete this._attributes[n],this.emit("attributesUpdated",{type:"remove",attributes:this._attributes,name:n}),this}replaceAttributes(n){if(!Be(n))throw new J("Graph.replaceAttributes: provided attributes are not a plain object.");return this._attributes=n,this.emit("attributesUpdated",{type:"replace",attributes:this._attributes}),this}mergeAttributes(n){if(!Be(n))throw new J("Graph.mergeAttributes: provided attributes are not a plain object.");return Ie(this._attributes,n),this.emit("attributesUpdated",{type:"merge",attributes:this._attributes,data:n}),this}updateAttributes(n){if(typeof n!="function")throw new J("Graph.updateAttributes: provided updater is not a function.");return this._attributes=n(this._attributes),this.emit("attributesUpdated",{type:"update",attributes:this._attributes}),this}updateEachNodeAttributes(n,t){if(typeof n!="function")throw new J("Graph.updateEachNodeAttributes: expecting an updater function.");if(t&&!Ha(t))throw new J("Graph.updateEachNodeAttributes: invalid hints. Expecting an object having the following shape: {attributes?: [string]}");const e=this._nodes.values();let a,i;for(;a=e.next(),a.done!==!0;)i=a.value,i.attributes=n(i.key,i.attributes);this.emit("eachNodeAttributesUpdated",{hints:t||null})}updateEachEdgeAttributes(n,t){if(typeof n!="function")throw new J("Graph.updateEachEdgeAttributes: expecting an updater function.");if(t&&!Ha(t))throw new J("Graph.updateEachEdgeAttributes: invalid hints. Expecting an object having the following shape: {attributes?: [string]}");const e=this._edges.values();let a,i,s,o;for(;a=e.next(),a.done!==!0;)i=a.value,s=i.source,o=i.target,i.attributes=n(i.key,i.attributes,s.key,o.key,s.attributes,o.attributes,i.undirected);this.emit("eachEdgeAttributesUpdated",{hints:t||null})}forEachAdjacencyEntry(n){if(typeof n!="function")throw new J("Graph.forEachAdjacencyEntry: expecting a callback.");Ln(!1,!1,!1,this,n)}forEachAdjacencyEntryWithOrphans(n){if(typeof n!="function")throw new J("Graph.forEachAdjacencyEntryWithOrphans: expecting a callback.");Ln(!1,!1,!0,this,n)}forEachAssymetricAdjacencyEntry(n){if(typeof n!="function")throw new J("Graph.forEachAssymetricAdjacencyEntry: expecting a callback.");Ln(!1,!0,!1,this,n)}forEachAssymetricAdjacencyEntryWithOrphans(n){if(typeof n!="function")throw new J("Graph.forEachAssymetricAdjacencyEntryWithOrphans: expecting a callback.");Ln(!1,!0,!0,this,n)}nodes(){return Array.from(this._nodes.keys())}forEachNode(n){if(typeof n!="function")throw new J("Graph.forEachNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)a=e.value,n(a.key,a.attributes)}findNode(n){if(typeof n!="function")throw new J("Graph.findNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,n(a.key,a.attributes))return a.key}mapNodes(n){if(typeof n!="function")throw new J("Graph.mapNode: expecting a callback.");const t=this._nodes.values();let e,a;const i=new Array(this.order);let s=0;for(;e=t.next(),e.done!==!0;)a=e.value,i[s++]=n(a.key,a.attributes);return i}someNode(n){if(typeof n!="function")throw new J("Graph.someNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,n(a.key,a.attributes))return!0;return!1}everyNode(n){if(typeof n!="function")throw new J("Graph.everyNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,!n(a.key,a.attributes))return!1;return!0}filterNodes(n){if(typeof n!="function")throw new J("Graph.filterNodes: expecting a callback.");const t=this._nodes.values();let e,a;const i=[];for(;e=t.next(),e.done!==!0;)a=e.value,n(a.key,a.attributes)&&i.push(a.key);return i}reduceNodes(n,t){if(typeof n!="function")throw new J("Graph.reduceNodes: expecting a callback.");if(arguments.length<2)throw new J("Graph.reduceNodes: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.");let e=t;const a=this._nodes.values();let i,s;for(;i=a.next(),i.done!==!0;)s=i.value,e=n(e,s.key,s.attributes);return e}nodeEntries(){const n=this._nodes.values();return{[Symbol.iterator](){return this},next(){const t=n.next();if(t.done)return t;const e=t.value;return{value:{node:e.key,attributes:e.attributes},done:!1}}}}export(){const n=new Array(this._nodes.size);let t=0;this._nodes.forEach((a,i)=>{n[t++]=au(i,a)});const e=new Array(this._edges.size);return t=0,this._edges.forEach((a,i)=>{e[t++]=iu(this.type,i,a)}),{options:{type:this.type,multi:this.multi,allowSelfLoops:this.allowSelfLoops},attributes:this.getAttributes(),nodes:n,edges:e}}import(n,t=!1){if(n instanceof Te)return n.forEachNode((l,u)=>{t?this.mergeNode(l,u):this.addNode(l,u)}),n.forEachEdge((l,u,d,c,h,g,p)=>{t?p?this.mergeUndirectedEdgeWithKey(l,d,c,u):this.mergeDirectedEdgeWithKey(l,d,c,u):p?this.addUndirectedEdgeWithKey(l,d,c,u):this.addDirectedEdgeWithKey(l,d,c,u)}),this;if(!Be(n))throw new J("Graph.import: invalid argument. Expecting a serialized graph or, alternatively, a Graph instance.");if(n.attributes){if(!Be(n.attributes))throw new J("Graph.import: invalid attributes. Expecting a plain object.");t?this.mergeAttributes(n.attributes):this.replaceAttributes(n.attributes)}let e,a,i,s,o;if(n.nodes){if(i=n.nodes,!Array.isArray(i))throw new J("Graph.import: invalid nodes. Expecting an array.");for(e=0,a=i.length;e<a;e++){s=i[e],ou(s);const{key:l,attributes:u}=s;t?this.mergeNode(l,u):this.addNode(l,u)}}if(n.edges){let l=!1;if(this.type==="undirected"&&(l=!0),i=n.edges,!Array.isArray(i))throw new J("Graph.import: invalid edges. Expecting an array.");for(e=0,a=i.length;e<a;e++){o=i[e],su(o);const{source:u,target:d,attributes:c,undirected:h=l}=o;let g;"key"in o?(g=t?h?this.mergeUndirectedEdgeWithKey:this.mergeDirectedEdgeWithKey:h?this.addUndirectedEdgeWithKey:this.addDirectedEdgeWithKey,g.call(this,o.key,u,d,c)):(g=t?h?this.mergeUndirectedEdge:this.mergeDirectedEdge:h?this.addUndirectedEdge:this.addDirectedEdge,g.call(this,u,d,c))}}return this}nullCopy(n){const t=new Te(Ie({},this._options,n));return t.replaceAttributes(Ie({},this.getAttributes())),t}emptyCopy(n){const t=this.nullCopy(n);return this._nodes.forEach((e,a)=>{const i=Ie({},e.attributes);e=new t.NodeDataClass(a,i),t._nodes.set(a,e)}),t}copy(n){if(n=n||{},typeof n.type=="string"&&n.type!==this.type&&n.type!=="mixed")throw new ue(`Graph.copy: cannot create an incompatible copy from "${this.type}" type to "${n.type}" because this would mean losing information about the current graph.`);if(typeof n.multi=="boolean"&&n.multi!==this.multi&&n.multi!==!0)throw new ue("Graph.copy: cannot create an incompatible copy by downgrading a multi graph to a simple one because this would mean losing information about the current graph.");if(typeof n.allowSelfLoops=="boolean"&&n.allowSelfLoops!==this.allowSelfLoops&&n.allowSelfLoops!==!0)throw new ue("Graph.copy: cannot create an incompatible copy from a graph allowing self loops to one that does not because this would mean losing information about the current graph.");const t=this.emptyCopy(n),e=this._edges.values();let a,i;for(;a=e.next(),a.done!==!0;)i=a.value,Eo(t,"copy",!1,i.undirected,i.key,i.source.key,i.target.key,Ie({},i.attributes));return t}toJSON(){return this.export()}toString(){return"[object Graph]"}inspect(){const n={};this._nodes.forEach((i,s)=>{n[s]=i.attributes});const t={},e={};this._edges.forEach((i,s)=>{const o=i.undirected?"--":"->";let l="",u=i.source.key,d=i.target.key,c;i.undirected&&u>d&&(c=u,u=d,d=c);const h=`(${u})${o}(${d})`;s.startsWith("geid_")?this.multi&&(typeof e[h]>"u"?e[h]=0:e[h]++,l+=`${e[h]}. `):l+=`[${s}]: `,l+=h,t[l]=i.attributes});const a={};for(const i in this)this.hasOwnProperty(i)&&!$a.has(i)&&typeof this[i]!="function"&&typeof i!="symbol"&&(a[i]=this[i]);return a.attributes=this._attributes,a.nodes=n,a.edges=t,Ze(a,"constructor",this.constructor),a}}typeof Symbol<"u"&&(Te.prototype[Symbol.for("nodejs.util.inspect.custom")]=Te.prototype.inspect);du.forEach(r=>{["add","merge","update"].forEach(n=>{const t=r.name(n),e=n==="add"?Eo:fu;r.generateKey?Te.prototype[t]=function(a,i,s){return e(this,t,!0,(r.type||this.type)==="undirected",null,a,i,s,n==="update")}:Te.prototype[t]=function(a,i,s,o){return e(this,t,!1,(r.type||this.type)==="undirected",a,i,s,o,n==="update")}})});Tl(Te);Il(Te);Yl(Te);ru(Te);class wo extends Te{constructor(n){const t=Ie({type:"directed"},n);if("multi"in t&&t.multi!==!1)throw new J("DirectedGraph.from: inconsistent indication that the graph should be multi in given options!");if(t.type!=="directed")throw new J('DirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class Ao extends Te{constructor(n){const t=Ie({type:"undirected"},n);if("multi"in t&&t.multi!==!1)throw new J("UndirectedGraph.from: inconsistent indication that the graph should be multi in given options!");if(t.type!=="undirected")throw new J('UndirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class Ro extends Te{constructor(n){const t=Ie({multi:!0},n);if("multi"in t&&t.multi!==!0)throw new J("MultiGraph.from: inconsistent indication that the graph should be simple in given options!");super(t)}}class Do extends Te{constructor(n){const t=Ie({type:"directed",multi:!0},n);if("multi"in t&&t.multi!==!0)throw new J("MultiDirectedGraph.from: inconsistent indication that the graph should be simple in given options!");if(t.type!=="directed")throw new J('MultiDirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class Co extends Te{constructor(n){const t=Ie({type:"undirected",multi:!0},n);if("multi"in t&&t.multi!==!0)throw new J("MultiUndirectedGraph.from: inconsistent indication that the graph should be simple in given options!");if(t.type!=="undirected")throw new J('MultiUndirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}function en(r){r.from=function(n,t){const e=Ie({},n.options,t),a=new r(e);return a.import(n),a}}en(Te);en(wo);en(Ao);en(Ro);en(Do);en(Co);Te.Graph=Te;Te.DirectedGraph=wo;Te.UndirectedGraph=Ao;Te.MultiGraph=Ro;Te.MultiDirectedGraph=Do;Te.MultiUndirectedGraph=Co;Te.InvalidArgumentsGraphError=J;Te.NotFoundGraphError=X;Te.UsageGraphError=ue;function jr(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function ga(r,n){if(r){if(typeof r=="string")return jr(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?jr(r,n):void 0}}function gu(r){if(Array.isArray(r))return r}function pu(r,n){var t=r==null?null:typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(t!=null){var e,a,i,s,o=[],l=!0,u=!1;try{if(i=(t=t.call(r)).next,n===0){if(Object(t)!==t)return;l=!1}else for(;!(l=(e=i.call(t)).done)&&(o.push(e.value),o.length!==n);l=!0);}catch(d){u=!0,a=d}finally{try{if(!l&&t.return!=null&&(s=t.return(),Object(s)!==s))return}finally{if(u)throw a}}return o}}function vu(){throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function we(r,n){return gu(r)||pu(r,n)||ga(r,n)||vu()}function V(r,n){var t=typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(!t){if(Array.isArray(r)||(t=ga(r))||n){t&&(r=t);var e=0,a=function(){};return{s:a,n:function(){return e>=r.length?{done:!0}:{done:!1,value:r[e++]}},e:function(l){throw l},f:a}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var i,s=!0,o=!1;return{s:function(){t=t.call(r)},n:function(){var l=t.next();return s=l.done,l},e:function(l){o=!0,i=l},f:function(){try{s||t.return==null||t.return()}finally{if(o)throw i}}}}function it(){return Float32Array.of(1,0,0,0,1,0,0,0,1)}function Pn(r,n,t){return r[0]=n,r[4]=typeof t=="number"?t:n,r}function qa(r,n){var t=Math.sin(n),e=Math.cos(n);return r[0]=e,r[1]=t,r[3]=-t,r[4]=e,r}function Xa(r,n,t){return r[6]=n,r[7]=t,r}function bt(r,n){var t=r[0],e=r[1],a=r[2],i=r[3],s=r[4],o=r[5],l=r[6],u=r[7],d=r[8],c=n[0],h=n[1],g=n[2],p=n[3],b=n[4],m=n[5],f=n[6],y=n[7],x=n[8];return r[0]=c*t+h*i+g*l,r[1]=c*e+h*s+g*u,r[2]=c*a+h*o+g*d,r[3]=p*t+b*i+m*l,r[4]=p*e+b*s+m*u,r[5]=p*a+b*o+m*d,r[6]=f*t+y*i+x*l,r[7]=f*e+y*s+x*u,r[8]=f*a+y*o+x*d,r}function ko(r,n){var t=Math.cos(n),e=Math.sin(n);return{x:t*r.x+e*r.y,y:-e*r.x+t*r.y}}function Sn(r,n){var t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:1,e=r[0],a=r[1],i=r[3],s=r[4],o=r[6],l=r[7],u=n.x,d=n.y;return{x:u*e+d*i+o*t,y:u*a+d*s+l*t}}function mu(r,n){var t=r.height/r.width,e=n.height/n.width;return t<1&&e>1||t>1&&e<1?1:Math.min(Math.max(e,1/e),Math.max(1/t,t))}function kt(r,n,t,e,a){var i=r.angle,s=r.ratio,o=r.x,l=r.y,u=n.width,d=n.height,c=it(),h=Math.min(u,d)-2*e,g=mu(n,t);return a?(bt(c,Xa(it(),o,l)),bt(c,Pn(it(),s)),bt(c,qa(it(),i)),bt(c,Pn(it(),u/h/2/g,d/h/2/g))):(bt(c,Pn(it(),2*(h/u)*g,2*(h/d)*g)),bt(c,qa(it(),-i)),bt(c,Pn(it(),1/s)),bt(c,Xa(it(),-o,-l))),c}function bu(r,n,t){var e=Sn(r,{x:Math.cos(n.angle),y:Math.sin(n.angle)},0),a=e.x,i=e.y;return 1/Math.sqrt(Math.pow(a,2)+Math.pow(i,2))/t.width}function Lo(r,n,t,e,a){var i=Math.floor(n/a*e),s=Math.floor(r.drawingBufferHeight/a-t/a*e);return[i,s]}var mn={black:"#000000",silver:"#C0C0C0",gray:"#808080",grey:"#808080",white:"#FFFFFF",maroon:"#800000",red:"#FF0000",purple:"#800080",fuchsia:"#FF00FF",green:"#008000",lime:"#00FF00",olive:"#808000",yellow:"#FFFF00",navy:"#000080",blue:"#0000FF",teal:"#008080",aqua:"#00FFFF",darkblue:"#00008B",mediumblue:"#0000CD",darkgreen:"#006400",darkcyan:"#008B8B",deepskyblue:"#00BFFF",darkturquoise:"#00CED1",mediumspringgreen:"#00FA9A",springgreen:"#00FF7F",cyan:"#00FFFF",midnightblue:"#191970",dodgerblue:"#1E90FF",lightseagreen:"#20B2AA",forestgreen:"#228B22",seagreen:"#2E8B57",darkslategray:"#2F4F4F",darkslategrey:"#2F4F4F",limegreen:"#32CD32",mediumseagreen:"#3CB371",turquoise:"#40E0D0",royalblue:"#4169E1",steelblue:"#4682B4",darkslateblue:"#483D8B",mediumturquoise:"#48D1CC",indigo:"#4B0082",darkolivegreen:"#556B2F",cadetblue:"#5F9EA0",cornflowerblue:"#6495ED",rebeccapurple:"#663399",mediumaquamarine:"#66CDAA",dimgray:"#696969",dimgrey:"#696969",slateblue:"#6A5ACD",olivedrab:"#6B8E23",slategray:"#708090",slategrey:"#708090",lightslategray:"#778899",lightslategrey:"#778899",mediumslateblue:"#7B68EE",lawngreen:"#7CFC00",chartreuse:"#7FFF00",aquamarine:"#7FFFD4",skyblue:"#87CEEB",lightskyblue:"#87CEFA",blueviolet:"#8A2BE2",darkred:"#8B0000",darkmagenta:"#8B008B",saddlebrown:"#8B4513",darkseagreen:"#8FBC8F",lightgreen:"#90EE90",mediumpurple:"#9370DB",darkviolet:"#9400D3",palegreen:"#98FB98",darkorchid:"#9932CC",yellowgreen:"#9ACD32",sienna:"#A0522D",brown:"#A52A2A",darkgray:"#A9A9A9",darkgrey:"#A9A9A9",lightblue:"#ADD8E6",greenyellow:"#ADFF2F",paleturquoise:"#AFEEEE",lightsteelblue:"#B0C4DE",powderblue:"#B0E0E6",firebrick:"#B22222",darkgoldenrod:"#B8860B",mediumorchid:"#BA55D3",rosybrown:"#BC8F8F",darkkhaki:"#BDB76B",mediumvioletred:"#C71585",indianred:"#CD5C5C",peru:"#CD853F",chocolate:"#D2691E",tan:"#D2B48C",lightgray:"#D3D3D3",lightgrey:"#D3D3D3",thistle:"#D8BFD8",orchid:"#DA70D6",goldenrod:"#DAA520",palevioletred:"#DB7093",crimson:"#DC143C",gainsboro:"#DCDCDC",plum:"#DDA0DD",burlywood:"#DEB887",lightcyan:"#E0FFFF",lavender:"#E6E6FA",darksalmon:"#E9967A",violet:"#EE82EE",palegoldenrod:"#EEE8AA",lightcoral:"#F08080",khaki:"#F0E68C",aliceblue:"#F0F8FF",honeydew:"#F0FFF0",azure:"#F0FFFF",sandybrown:"#F4A460",wheat:"#F5DEB3",beige:"#F5F5DC",whitesmoke:"#F5F5F5",mintcream:"#F5FFFA",ghostwhite:"#F8F8FF",salmon:"#FA8072",antiquewhite:"#FAEBD7",linen:"#FAF0E6",lightgoldenrodyellow:"#FAFAD2",oldlace:"#FDF5E6",magenta:"#FF00FF",deeppink:"#FF1493",orangered:"#FF4500",tomato:"#FF6347",hotpink:"#FF69B4",coral:"#FF7F50",darkorange:"#FF8C00",lightsalmon:"#FFA07A",orange:"#FFA500",lightpink:"#FFB6C1",pink:"#FFC0CB",gold:"#FFD700",peachpuff:"#FFDAB9",navajowhite:"#FFDEAD",moccasin:"#FFE4B5",bisque:"#FFE4C4",mistyrose:"#FFE4E1",blanchedalmond:"#FFEBCD",papayawhip:"#FFEFD5",lavenderblush:"#FFF0F5",seashell:"#FFF5EE",cornsilk:"#FFF8DC",lemonchiffon:"#FFFACD",floralwhite:"#FFFAF0",snow:"#FFFAFA",lightyellow:"#FFFFE0",ivory:"#FFFFF0"},Po=new Int8Array(4),Hn=new Int32Array(Po.buffer,0,1),Io=new Float32Array(Po.buffer,0,1),yu=/^\s*rgba?\s*\(/,xu=/^\s*rgba?\s*\(\s*([0-9]*)\s*,\s*([0-9]*)\s*,\s*([0-9]*)(?:\s*,\s*(.*)?)?\)\s*$/;function rr(r){var n=0,t=0,e=0,a=1,i=r.toLowerCase();if(i==="transparent")return{r:0,g:0,b:0,a:0};if(i in mn)return rr(mn[i]);if(r[0]==="#")r.length===4?(n=parseInt(r.charAt(1)+r.charAt(1),16),t=parseInt(r.charAt(2)+r.charAt(2),16),e=parseInt(r.charAt(3)+r.charAt(3),16)):(n=parseInt(r.charAt(1)+r.charAt(2),16),t=parseInt(r.charAt(3)+r.charAt(4),16),e=parseInt(r.charAt(5)+r.charAt(6),16)),r.length===9&&(a=parseInt(r.charAt(7)+r.charAt(8),16)/255);else if(yu.test(r)){var s=r.match(xu);s&&(n=+s[1],t=+s[2],e=+s[3],s[4]&&(a=+s[4]))}return{r:n,g:t,b:e,a}}function _u(r){var n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:!1,t=rr(r),e=t.r,a=t.g,i=t.b,s=t.a;return n?[e/255*s,a/255*s,i/255*s,s]:[e/255,a/255,i/255,s]}var qt={};for(var In in mn)qt[In]=dt(mn[In]),qt[mn[In]]=qt[In];function Tu(r,n,t,e,a){return Hn[0]=e<<24|t<<16|n<<8|r,Hn[0]=Hn[0]&4278190079,Io[0]}function dt(r){if(r=r.toLowerCase(),typeof qt[r]<"u")return qt[r];var n=rr(r),t=n.r,e=n.g,a=n.b,i=n.a;i=i*255|0;var s=Tu(t,e,a,i);return qt[r]=s,s}function It(r,n){Io[0]=dt(r);var t=Hn[0],e=t&255,a=t>>8&255,i=t>>16&255,s=t>>24&255;return[e,a,i,s]}function Qn(r){var n=r>>>8&255,t=r>>>16&255,e=r>>>24&255,a=r&255;return(a<<24|e<<16|t<<8|n)>>>0}function Fo(r,n,t,e){return(t<<24|n<<16|r<<8|e)>>>0}function Su(r,n,t,e,a,i){var s=Lo(r,t,e,a,i),o=we(s,2),l=o[0],u=o[1],d=new Uint8Array(4);r.bindFramebuffer(r.FRAMEBUFFER,n),r.readPixels(l,u,1,1,r.RGBA,r.UNSIGNED_BYTE,d);var c=we(d,4),h=c[0],g=c[1],p=c[2],b=c[3];return[h,g,p,b]}function Eu(r){var n=rr(r),t=n.r,e=n.g,a=n.b,i=n.a,s=(t/255).toFixed(6),o=(e/255).toFixed(6),l=(a/255).toFixed(6),u=i.toFixed(6);return"vec4(".concat(s,", ").concat(o,", ").concat(l,", ").concat(u,")")}function wu(r,n){if(typeof r!="object"||!r)return r;var t;if(typeof Symbol<"u"&&(t=r[Symbol.toPrimitive])!==void 0){var e=t.call(r,n);if(typeof e!="object")return e;throw new TypeError("@@toPrimitive must return a primitive value.")}return String(r)}function No(r){var n=wu(r,"string");return typeof n=="symbol"?n:n+""}function I(r,n,t){return(n=No(n))in r?Object.defineProperty(r,n,{value:t,enumerable:!0,configurable:!0,writable:!0}):r[n]=t,r}function Ya(r,n){var t=Object.keys(r);if(Object.getOwnPropertySymbols){var e=Object.getOwnPropertySymbols(r);n&&(e=e.filter(function(a){return Object.getOwnPropertyDescriptor(r,a).enumerable})),t.push.apply(t,e)}return t}function Y(r){for(var n=1;n<arguments.length;n++){var t=arguments[n]!=null?arguments[n]:{};n%2?Ya(Object(t),!0).forEach(function(e){I(r,e,t[e])}):Object.getOwnPropertyDescriptors?Object.defineProperties(r,Object.getOwnPropertyDescriptors(t)):Ya(Object(t)).forEach(function(e){Object.defineProperty(r,e,Object.getOwnPropertyDescriptor(t,e))})}return r}function ye(r,n){if(!(r instanceof n))throw new TypeError("Cannot call a class as a function")}function Ka(r,n){for(var t=0;t<n.length;t++){var e=n[t];e.enumerable=e.enumerable||!1,e.configurable=!0,"value"in e&&(e.writable=!0),Object.defineProperty(r,No(e.key),e)}}function xe(r,n,t){return n&&Ka(r.prototype,n),t&&Ka(r,t),Object.defineProperty(r,"prototype",{writable:!1}),r}function Xt(r){return Xt=Object.setPrototypeOf?Object.getPrototypeOf.bind():function(n){return n.__proto__||Object.getPrototypeOf(n)},Xt(r)}function Go(){try{var r=!Boolean.prototype.valueOf.call(Reflect.construct(Boolean,[],function(){}))}catch{}return(Go=function(){return!!r})()}function Au(r){if(r===void 0)throw new ReferenceError("this hasn't been initialised - super() hasn't been called");return r}function Ru(r,n){if(n&&(typeof n=="object"||typeof n=="function"))return n;if(n!==void 0)throw new TypeError("Derived constructors may only return object or undefined");return Au(r)}function Ne(r,n,t){return n=Xt(n),Ru(r,Go()?Reflect.construct(n,t||[],Xt(r).constructor):n.apply(r,t))}function Hr(r,n){return Hr=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(t,e){return t.__proto__=e,t},Hr(r,n)}function Ge(r,n){if(typeof n!="function"&&n!==null)throw new TypeError("Super expression must either be null or a function");r.prototype=Object.create(n&&n.prototype,{constructor:{value:r,writable:!0,configurable:!0}}),Object.defineProperty(r,"prototype",{writable:!1}),n&&Hr(r,n)}function Du(r){if(Array.isArray(r))return jr(r)}function Cu(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function ku(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function ce(r){return Du(r)||Cu(r)||ga(r)||ku()}function _e(r){"@babel/helpers - typeof";return _e=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(n){return typeof n}:function(n){return n&&typeof Symbol=="function"&&n.constructor===Symbol&&n!==Symbol.prototype?"symbol":typeof n},_e(r)}function xt(r){return _e(r)==="object"&&r!==null&&"attribute"in r}function Lu(){var r=`
float sdf_circle(vec2 uv, float size) {
  return length(uv) - size;
}
`;return{name:"circle",glsl:r,uniforms:[]}}function zo(r){var n,t=WebGL2RenderingContext,e=t.UNSIGNED_BYTE,a=(n=void 0)!==null&&n!==void 0?n:{attribute:"color"};if(!xt(a)){var i=a,s=`
vec4 layer_fill() {
  return `.concat(Eu(i),`;
}
`);return{name:"fill",uniforms:[],attributes:[],glsl:s}}var o=a.attribute,l=`
vec4 layer_fill(vec4 v_fillColor) {
  return v_fillColor;
}
`;return{name:"fill",uniforms:[],attributes:[{name:"fillColor",size:4,type:e,normalized:!0,source:o}],glsl:l}}function tn(r){{var n=`
// Plain solid color layer
vec4 layer_plain(EdgeContext ctx) {
  return v_color;
}
`;return{name:"plain",glsl:n,uniforms:[],attributes:[]}}}function Mo(){var r=`
// Position at parameter t ∈ [0, 1]
vec2 path_straight_position(float t, vec2 source, vec2 target) {
  return mix(source, target, t);
}

// Total length of the path (analytical - more efficient than sampling)
float path_straight_length(vec2 source, vec2 target) {
  return length(target - source);
}
`;return{name:"straight",segments:1,minBodyLengthRatio:0,linearParameterization:!0,glsl:r,uniforms:[],attributes:[]}}function Wo(r){var n={},t=n.segments,e=t===void 0?32:t,a=`
const float LOOP_PI = 3.141592653589793;

float loopWorldRadius() {
  float nodeWorldRadius = v_sourceNodeSize * u_correctionRatio / u_sizeRatio;
  return max(v_loopRadius * nodeWorldRadius, 0.001);
}

// Cubic Bézier with P0 = P3 = source.
// Control points extend outward orthogonal to the node surface at exit/entry angles.
vec2 path_loop_position(float t, vec2 source, vec2 target) {
  float R = loopWorldRadius();
  float angle = v_loopAngle + (v_loopFixedOrientation > 0.5 ? u_cameraAngle : 0.0);
  float halfSpread = v_loopSpread * 0.5;

  float exitAngle = angle - halfSpread;
  float entryAngle = angle + halfSpread;

  // Control point distance: at t=0.5 the Bézier reaches 0.75 * cpDist * cos(halfSpread)
  // from source. Solve for cpDist so the loop tip reaches exactly R.
  float cpDist = R / (0.75 * cos(halfSpread));

  vec2 cp1 = source + cpDist * vec2(cos(exitAngle), sin(exitAngle));
  vec2 cp2 = source + cpDist * vec2(cos(entryAngle), sin(entryAngle));

  float u = 1.0 - t;
  vec2 d1 = cp1 - source;
  vec2 d2 = cp2 - source;
  return source + 3.0 * t * u * (u * d1 + t * d2);
}

// Approximate arc length via chord sampling
float path_loop_length(vec2 source, vec2 target) {
  float len = 0.0;
  vec2 prev = path_loop_position(0.0, source, target);
  const int STEPS = 16;
  for (int i = 1; i <= STEPS; i++) {
    float t = float(i) / float(STEPS);
    vec2 cur = path_loop_position(t, source, target);
    len += length(cur - prev);
    prev = cur;
  }
  return len;
}
`;return{name:"loop",segments:e,glsl:a,needsNodeSize:!0,uniforms:[],attributes:[{name:"loopRadius",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopAngle",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopSpread",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopFixedOrientation",size:1,type:WebGL2RenderingContext.FLOAT}],variables:{loopRadius:{type:"number",default:4},loopAngle:{type:"number",default:Math.PI/4},loopSpread:{type:"number",default:80*Math.PI/180},loopFixedOrientation:{type:"number",default:0}},spread:{variable:"loopRadius",compute:function(s){return s+4}}}}function Pu(r){return _e(r)==="object"&&"glsl"in r&&!("attributes"in r)}function Iu(r){return _e(r)==="object"&&"glsl"in r&&!("attributes"in r)}var $r={shapes:[Lu()],variables:{},layers:[zo()],label:{},backdrop:{},labelAttachments:{}},$n={paths:[Mo(),Wo()],extremities:[],variables:{},layers:[tn()],defaultHead:"none",defaultTail:"none",label:{}},Vr=["nodes","topNodes"],qr=["edges","topEdges"],Xr=[].concat(qr,Vr),Fu={nodes:$r,edges:$n,depthLayers:ce(Xr)},Nu=function(n){return n},Gu=function(n){return n*n},zu=function(n){return n*(2-n)},Mu=function(n){return(n*=2)<1?.5*n*n:-.5*(--n*(n-2)-1)},Wu=function(n){return n*n*n},Bu=function(n){return--n*n*n+1},Ou=function(n){return(n*=2)<1?.5*n*n*n:.5*((n-=2)*n*n+2)},Uu=function(n){return n===0?0:Math.pow(2,10*(n-1))},ju=function(n){return n===1?1:1-Math.pow(2,-10*n)},Hu=function(n){return n===0?0:n===1?1:n<.5?Math.pow(2,10*(2*n-1))/2:(2-Math.pow(2,-10*(2*n-1)))/2},Za={linear:Nu,quadraticIn:Gu,quadraticOut:zu,quadraticInOut:Mu,cubicIn:Wu,cubicOut:Bu,cubicInOut:Ou,exponentialIn:Uu,exponentialOut:ju,exponentialInOut:Hu};function Bo(r){return r?typeof r=="function"?r:Za[r]:Za.linear}function pa(r){return _e(r)==="object"&&r!==null&&"attribute"in r}function Oo(r){return typeof r=="function"}function Uo(r){return _e(r)==="object"&&r!==null&&"when"in r&&typeof r.when=="function"&&"then"in r}function jo(r){return _e(r)==="object"&&r!==null&&"whenState"in r&&"then"in r}function Ho(r){return _e(r)==="object"&&r!==null&&"whenData"in r&&"then"in r}var $u={isHovered:!1,isLabelHovered:!1,isHidden:!1,isHighlighted:!1,isDragged:!1},Vu={isHovered:!1,isLabelHovered:!1,isHidden:!1,isHighlighted:!1,parallelIndex:0,parallelCount:1},qu={isIdle:!0,isPanning:!1,isZooming:!1,isDragging:!1,hasHovered:!1,hasHighlighted:!1};function Xu(r){return Y(Y({},$u),r)}function Yu(r){return Y(Y({},Vu),r)}function Qa(r){return Y(Y({},qu),r)}var $o={x:{attribute:"x"},y:{attribute:"y"},size:{whenState:"isHovered",then:{attribute:"size",defaultValue:12},else:{attribute:"size",defaultValue:10}},color:{attribute:"color",defaultValue:"#666"},label:{attribute:"label"},visibility:{whenState:"isHidden",then:"hidden",else:"visible"},labelVisibility:{whenState:"isHovered",then:"visible",else:"auto"},backdropVisibility:{whenState:"isHovered",then:"visible",else:"hidden"},backdropColor:"#ffffff",backdropShadowColor:"rgba(0, 0, 0, 0.5)",backdropShadowBlur:12,backdropPadding:6},Vo={size:{attribute:"size",defaultValue:1},color:{attribute:"color",defaultValue:"#ccc"},label:{attribute:"label"},visibility:{whenState:"isHidden",then:"hidden",else:"visible"}},Ja={nodes:$o,edges:Vo},mr={nodes:Y(Y({},$o),{},{depth:{whenState:"isHovered",then:"topNodes",else:"nodes"}}),edges:Y(Y({},Vo),{},{depth:{whenState:["isHighlighted","isHovered"],then:"topEdges",else:"edges"}})};function Ku(r){return"min"in r||"max"in r||"minValue"in r||"maxValue"in r||"easing"in r}function Zu(r){return"dict"in r}function ar(r,n){return typeof r=="string"?n[r]===!0:Array.isArray(r)?r.every(function(t){return n[t]===!0}):_e(r)==="object"&&r!==null?Object.entries(r).every(function(t){var e=we(t,2),a=e[0],i=e[1];return n[a]===i}):!1}function Qu(r,n){var t=n[r.attribute];return t===void 0?r.defaultValue:t}function Ju(r,n,t){var e,a,i,s,o=n[r.attribute];if(o===void 0)return r.defaultValue;var l=Number(o);if(isNaN(l))return r.defaultValue;if(r.min===void 0&&r.max===void 0)return l;var u=(e=r.minValue)!==null&&e!==void 0?e:l,d=(a=r.maxValue)!==null&&a!==void 0?a:l;if(d===u){var c;return(c=r.min)!==null&&c!==void 0?c:l}var h=(l-u)/(d-u);h=Math.max(0,Math.min(1,h));var g=Bo(r.easing);h=g(h);var p=(i=r.min)!==null&&i!==void 0?i:0,b=(s=r.max)!==null&&s!==void 0?s:1;return p+h*(b-p)}function ed(r,n){var t=n[r.attribute];if(t===void 0)return r.defaultValue;var e=String(t);return e in r.dict?r.dict[e]:r.defaultValue}function td(r,n,t){return Zu(r)?ed(r,n):Ku(r)?Ju(r,n):Qu(r,n)}function qo(r,n){return typeof r=="string"?!!n[r]:Array.isArray(r)?r.every(function(t){return!!n[t]}):_e(r)==="object"&&r!==null?Object.entries(r).every(function(t){var e=we(t,2),a=e[0],i=e[1];return n[a]===i}):!1}function Vn(r,n,t,e,a,i){if(r==null)return i;if(_e(r)!=="object"&&typeof r!="function")return r;if(Uo(r)){var s=r.when(n,t,e,a)?r.then:r.else;return s===void 0?i:Vn(s,n,t,e,a,i)}if(jo(r)){var o=ar(r.whenState,t)?r.then:r.else;return o===void 0?i:Vn(o,n,t,e,a,i)}if(Ho(r)){var l=qo(r.whenData,n)?r.then:r.else;return l===void 0?i:Vn(l,n,t,e,a,i)}if(Oo(r)){var u=r(n,t,e,a);return u??i}if(pa(r)){var d=td(r,n);return d??i}return r}function ot(r){if(r==null)return"static";if(Uo(r))return"graph-state";if(jo(r)){var n=ot(r.then),t=r.else!==void 0?ot(r.else):"static";return Qe("item-state",Qe(n,t))}if(Ho(r)){var e=ot(r.then),a=r.else!==void 0?ot(r.else):"static";return Qe(e,a)}return Oo(r)?"graph-state":(pa(r),"static")}function Qe(r,n){return r==="graph-state"||n==="graph-state"?"graph-state":r==="item-state"||n==="item-state"?"item-state":"static"}function ei(r){if(!r)return{dependency:"static",xAttribute:null,yAttribute:null};var n=Array.isArray(r)?r:[r],t="static",e=null,a=null,i=V(n),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;if("matchData"in o&&"cases"in o)for(var l=o.cases,u=0,d=Object.values(l);u<d.length;u++)for(var c=d[u],h=0,g=Object.values(c);h<g.length;h++){var p=g[h];t=Qe(t,ot(p))}else if("matchState"in o&&"cases"in o){t=Qe(t,"item-state");for(var b=o.cases,m=0,f=Object.values(b);m<f.length;m++)for(var y=f[m],x=0,v=Object.values(y);x<v.length;x++){var _=v[x];t=Qe(t,ot(_))}}else if("when"in o&&"then"in o)t="graph-state";else if("whenState"in o){t=Qe(t,"item-state");var T=o.then;if(T&&_e(T)==="object")for(var w=0,E=Object.values(T);w<E.length;w++){var C=E[w];t=Qe(t,ot(C))}var R=o.else;if(R&&_e(R)==="object")for(var G=0,D=Object.values(R);G<D.length;G++){var S=D[G];t=Qe(t,ot(S))}}else if("whenData"in o){var N=o.then;if(N&&_e(N)==="object")for(var z=0,L=Object.values(N);z<L.length;z++){var A=L[z];t=Qe(t,ot(A))}var F=o.else;if(F&&_e(F)==="object")for(var P=0,M=Object.values(F);P<M.length;P++){var $=M[P];t=Qe(t,ot($))}}else for(var j=0,O=Object.entries(o);j<O.length;j++){var q=we(O[j],2),Z=q[0],U=q[1];if(!ma.has(Z)&&(t=Qe(t,ot(U)),(Z==="x"||Z==="y")&&pa(U))){var ie=U.attribute;Z==="x"&&!e&&(e=ie),Z==="y"&&!a&&(a=ie)}}}}catch(oe){i.e(oe)}finally{i.f()}return{dependency:t,xAttribute:e,yAttribute:a}}var yt={size:10,color:"#666",opacity:1,shape:"circle",rotationAlignment:"viewport",labelRotationAlignment:"viewport",visibility:"visible",depth:"nodes",zIndex:0,label:"",labelColor:"#000",labelSize:12,labelFont:"sans-serif",labelVisibility:"auto",labelPosition:"right",labelAngle:0,labelDepth:"nodes",backdropVisibility:"hidden",backdropColor:"transparent",backdropShadowColor:"transparent",backdropShadowBlur:0,backdropPadding:0,backdropBorderColor:"transparent",backdropBorderWidth:0,backdropCornerRadius:0,backdropLabelPadding:-1,backdropArea:"both",labelAttachment:null,labelAttachmentPlacement:"below"},va={size:1,color:"#ccc",opacity:1,path:"straight",selfLoopPath:"loop",parallelSpread:.25,tail:"none",head:"none",visibility:"visible",depth:"edges",zIndex:0,label:"",labelColor:"#666",labelVisibility:"auto",labelDepth:"edges"},ma=new Set(["when","whenState","whenData","then","else"]),ti=Object.keys(yt),nd=Object.values(yt),ni=Object.keys(va),rd=Object.values(va);function Ot(r,n,t,e,a,i,s){for(var o in n){var l;if(!ma.has(o)){var u=(l=r[o])!==null&&l!==void 0?l:s[o];r[o]=Vn(n[o],t,e,a,i,u)}}"depth"in n&&!("labelDepth"in n)&&(r.labelDepth=r.depth)}function Xo(r,n,t,e,a,i,s){var o=V(n),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;if("matchData"in u&&"cases"in u){var d,c=String((d=t[u.matchData])!==null&&d!==void 0?d:""),h=u.cases;c in h&&Ot(r,h[c],t,e,a,i,s)}else if("matchState"in u&&"cases"in u){var g,p=String((g=e[u.matchState])!==null&&g!==void 0?g:""),b=u.cases;p in b&&Ot(r,b[p],t,e,a,i,s)}else if("when"in u&&"then"in u){var m=u.when;if(!m(t,e,a,i))continue;Ot(r,u.then,t,e,a,i,s)}else if("whenState"in u&&"then"in u){if(!ar(u.whenState,e))continue;Ot(r,u.then,t,e,a,i,s)}else if("whenData"in u&&"then"in u){if(!qo(u.whenData,t))continue;Ot(r,u.then,t,e,a,i,s)}else Ot(r,u,t,e,a,i,s)}}catch(f){o.e(f)}finally{o.f()}}function ri(r,n,t,e,a,i){for(var s=i||{},o=s,l=0,u=ti.length;l<u;l++)o[ti[l]]=nd[l];if(o.x=void 0,o.y=void 0,o.labelBackgroundColor=void 0,o.labelBackgroundPadding=void 0,o.labelCursor=void 0,!r){var d,c,h,g,p;return o.x=(d=n.x)!==null&&d!==void 0?d:0,o.y=(c=n.y)!==null&&c!==void 0?c:0,s.size=(h=n.size)!==null&&h!==void 0?h:10,s.color=(g=n.color)!==null&&g!==void 0?g:"#666",s.label=(p=n.label)!==null&&p!==void 0?p:"",s}var b=Array.isArray(r)?r:[r];return Xo(o,b,n,t,e,a,yt),s}function ai(r,n,t,e,a,i){for(var s=i||{},o=s,l=0,u=ni.length;l<u;l++)o[ni[l]]=rd[l];if(!r){var d,c,h;return s.size=(d=n.size)!==null&&d!==void 0?d:1,s.color=(c=n.color)!==null&&c!==void 0?c:"#ccc",s.label=(h=n.label)!==null&&h!==void 0?h:"",s}var g=Array.isArray(r)?r:[r];return Xo(o,g,n,t,e,a,va),typeof o.labelPosition=="number"&&(o.labelPosition=void 0),s}function ad(r,n,t){var e,a;if(r==null)return t;if(typeof r=="function")return(e=r(n))!==null&&e!==void 0?e:t;if(_e(r)==="object"&&"when"in r){var i,s=r,o=s.when(n),l=o?s.then:s.else;return l===void 0?t:typeof l=="function"?(i=l(n))!==null&&i!==void 0?i:t:l??t}if(_e(r)==="object"&&"whenState"in r){var u,d=r,c=ar(d.whenState,n),h=c?d.then:d.else;return h===void 0?t:typeof h=="function"?(u=h(n))!==null&&u!==void 0?u:t:h??t}return(a=r)!==null&&a!==void 0?a:t}function ii(r,n){var t={};if(!r)return t;var e=Array.isArray(r)?r:[r],a=V(e),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;if("when"in s&&"then"in s){var o=s.when(n),l=o?s.then:s.else;l&&_e(l)==="object"&&br(t,l,n)}else if("whenState"in s&&"then"in s){var u=ar(s.whenState,n),d=u?s.then:s.else;d&&_e(d)==="object"&&br(t,d,n)}else br(t,s,n)}}catch(c){a.e(c)}finally{a.f()}return t}function br(r,n,t){for(var e=0,a=Object.entries(n);e<a.length;e++){var i=we(a[e],2),s=i[0],o=i[1];ma.has(s)||(r[s]=ad(o,t))}}var ba=(function(r){function n(){var t;return ye(this,n),t=Ne(this,n),t.rawEmitter=t,t}return Ge(n,r),xe(n)})(ua.EventEmitter),id=Fu;function oi(r,n){var t=n.size;if(t!==0){var e=r.length;r.length+=t;var a=0;n.forEach(function(i){r[e+a]=i,a++})}}function od(r){r=r||{};for(var n=0,t=arguments.length<=1?0:arguments.length-1;n<t;n++){var e=n+1<1||arguments.length<=n+1?void 0:arguments[n+1];e&&Object.assign(r,e)}return r}function cn(r,n){for(var t in n)if(Object.prototype.hasOwnProperty.call(n,t)&&n[t]!==r[t])return!0;return!1}function sd(r,n){var t=r,e=n;for(var a in t)if(Object.prototype.hasOwnProperty.call(t,a)&&t[a]!==e[a])return!1;for(var i in e)if(Object.prototype.hasOwnProperty.call(e,i)&&e[i]!==t[i])return!1;return!0}function Ut(r,n,t){t?r.add(n):r.delete(n)}var yr,si;function ir(){return si||(si=1,yr=function(n){return n!==null&&typeof n=="object"&&typeof n.addUndirectedEdgeWithKey=="function"&&typeof n.dropNode=="function"&&typeof n.multi=="boolean"}),yr}var ld=ir();const ud=la(ld);var dd={easing:"quadraticInOut",duration:150};function Lt(r){return r.labelVisibility==="visible"&&r.visibility!=="hidden"}function li(r){return r.backdropVisibility==="visible"&&r.visibility!=="hidden"}function xr(r){return[r.rotationAlignment==="graph"?1:0,r.labelRotationAlignment==="graph"?1:0]}function ui(r,n,t){var e=r[n];if(e)for(var a=0;a<e.length;a++){var i=e[a];if(!(t<i.offset||t>=i.offset+i.count)){if(i.count===1)e.splice(a,1);else if(t===i.offset)i.offset++,i.count--;else if(t===i.offset+i.count-1)i.count--;else{var s=t+1,o=i.offset+i.count-s;i.count=t-i.offset,e.splice(a+1,0,{offset:s,count:o})}return}}}function di(r,n,t){if(!r[n]){r[n]=[{offset:t,count:1}];return}for(var e=r[n],a=e.length,i=0;i<e.length;i++)if(t<e[i].offset){a=i;break}var s=a>0?e[a-1]:null,o=a<e.length?e[a]:null,l=s&&s.offset+s.count===t,u=o&&t+1===o.offset;l&&u?(s.count+=1+o.count,e.splice(a,1)):l?s.count++:u?(o.offset--,o.count++):e.splice(a,0,{offset:t,count:1})}function cd(r){if(!ud(r))throw new Error("Sigma: invalid graph instance.")}function Yr(r){var n=we(r.x,2),t=n[0],e=n[1],a=we(r.y,2),i=a[0],s=a[1],o=Math.max(e-t,s-i),l=(e+t)/2,u=(s+i)/2;(o===0||Math.abs(o)===1/0||isNaN(o))&&(o=1),isNaN(l)&&(l=0),isNaN(u)&&(u=0);var d=function(h){return{x:.5+(h.x-l)/o,y:.5+(h.y-u)/o}};return d.applyTo=function(c){c.x=.5+(c.x-l)/o,c.y=.5+(c.y-u)/o},d.inverse=function(c){return{x:l+o*(c.x-.5),y:u+o*(c.y-.5)}},d.ratio=o,d}var ya={hideEdgesOnMove:!1,hideLabelsOnMove:!1,renderLabels:!0,renderEdgeLabels:!1,edgeLabelAnchors:"nodeLabels",enableEdgeEvents:!1,nodeLabelEvents:!1,edgeLabelEvents:!1,pickingDownSizingRatio:2,nodePickingPadding:0,edgePickingPadding:4,labelPickingPadding:10,stagePadding:30,minEdgeThickness:1.7,antiAliasingFeather:1,antialiasEdges:!0,antialiasNodes:!0,dragTimeout:100,draggedEventsTolerance:3,inertiaDuration:200,inertiaRatio:3,zoomDuration:250,zoomingRatio:1.7,doubleClickTimeout:300,doubleClickZoomingRatio:2.2,doubleClickZoomingDuration:200,tapMoveTolerance:10,zoomToSizeRatioFunction:Math.sqrt,itemSizesReference:"positions",autoRescale:!0,autoRescaleContent:"positions",enableNodeDrag:!1,getDraggedNodes:function(n){return[n]},dragPositionToAttributes:null,labelDensity:1,labelGridCellSize:100,labelRenderedSizeThreshold:6,labelPixelSnapping:!0,minCameraRatio:null,maxCameraRatio:null,enableCameraZooming:!0,enableCameraPanning:!0,enableCameraRotation:!0,enableCameraMouseRotation:!0,cameraPanBoundaries:null,gestureTarget:"graph",sharedGestureWheelMessage:"Use Ctrl + scroll to zoom the graph",sharedGestureAppleWheelMessage:"Use ⌘ + scroll to zoom the graph",sharedGestureTouchMessage:"Use two fingers to move the graph",allowInvalidContainer:!1,DEBUG_displayPickingLayer:!1,DEBUG_logShaders:!1,DEBUG_logRenderStats:!1,DEBUG_gpuTimerQueries:!1};function _r(r){if(typeof r.labelDensity!="number"||r.labelDensity<0)throw new Error("Settings: invalid `labelDensity`. Expecting a positive number.");var n=r.minCameraRatio,t=r.maxCameraRatio;if(typeof n=="number"&&typeof t=="number"&&t<n)throw new Error("Settings: invalid camera ratio boundaries. Expecting `maxCameraRatio` to be greater than `minCameraRatio`.")}function hd(r){return od({},ya,r)}var fd=new Set(["italic","oblique"]),gd=new Set(["bold","bolder","lighter"]);function Tr(r){for(var n="normal",t="normal",e=r.trim(),a=e.split(/\s+/),i=0,s=0;s<a.length;s++){var o=a[s].toLowerCase();if(fd.has(o))t=o,i=s+1;else if(gd.has(o)||/^\d{3}$/.test(o))n=o,i=s+1;else if(o==="normal")i=s+1;else break}var l=a.slice(i).join(" ");return{family:l||e,weight:n,style:t}}function En(r,n,t){var e=document.createElement(r);if(n)for(var a in n)e.style[a]=n[a];if(t)for(var i in t)e.setAttribute(i,t[i]);return e}function Kr(){return typeof window.devicePixelRatio<"u"?window.devicePixelRatio:1}function pd(r){var n=r.type===WebGL2RenderingContext.FLOAT&&!r.normalized,t=r.type===WebGL2RenderingContext.UNSIGNED_BYTE&&r.size===4&&r.normalized;if(!n&&!t)throw new Error('Attribute "'.concat(r.name,'" is invalid: only non-normalized FLOAT and normalized UNSIGNED_BYTE with size 4 are supported.'));return r.normalized?1:r.size}function Sr(r){var n=0;return r.forEach(function(t){return n+=pd(t)}),n}function Yo(r,n,t){var e=r==="VERTEX"?n.VERTEX_SHADER:n.FRAGMENT_SHADER,a=n.createShader(e);if(a===null)throw new Error("loadShader: error while creating the shader");n.shaderSource(a,t),n.compileShader(a);var i=n.getShaderParameter(a,n.COMPILE_STATUS);if(!i){var s=n.getShaderInfoLog(a);throw n.deleteShader(a),new Error(`loadShader: error while compiling the shader:
`.concat(s,`
`).concat(t))}return a}function xa(r,n){return Yo("VERTEX",r,n)}function _a(r,n){return Yo("FRAGMENT",r,n)}function Ta(r,n){var t=r.createProgram();if(t===null)throw new Error("loadProgram: error while creating the program.");var e,a;for(e=0,a=n.length;e<a;e++)r.attachShader(t,n[e]);r.linkProgram(t);var i=r.getProgramParameter(t,r.LINK_STATUS);if(!i){var s=r.getProgramInfoLog(t);throw r.deleteProgram(t),new Error("loadProgram: error while linking the program: ".concat(s))}return t}function ci(r){var n=r.gl,t=r.buffer,e=r.program,a=r.vertexShader,i=r.fragmentShader;n.deleteShader(a),n.deleteShader(i),n.deleteProgram(e),n.deleteBuffer(t)}function Le(r){return r%1===0?r.toFixed(1):r.toString()}var Jn=new Map,Ko=new Map,vd=0;function Zo(r,n){var t,e=(t=r.variables)===null||t===void 0||(t=t[n.source||n.name.replace(/^a_/,"")])===null||t===void 0?void 0:t.default,a=typeof e=="number"?e:typeof n.defaultValue=="number"?n.defaultValue:0;return Le(a)}function or(r,n,t){var e,a=arguments.length>3&&arguments[3]!==void 0?arguments[3]:function(s){return"v_".concat(s.name.replace(/^a_/,""))},i=[n,t].concat(ce(r.uniforms.filter(function(s){return s.type==="float"}).map(function(s){var o;return Le((o=s.value)!==null&&o!==void 0?o:0)})),ce(((e=r.attributes)!==null&&e!==void 0?e:[]).map(a)));return"sdf_".concat(r.name,"(").concat(i.join(", "),")")}function md(r){var n,t=r.name,e=r.uniforms.filter(function(s){return s.type==="float"&&s.value!==void 0&&s.value!==0}).map(function(s){return"".concat(s.name.replace("u_",""),"=").concat(s.value)}).sort(),a=((n=r.attributes)!==null&&n!==void 0?n:[]).map(function(s){var o;return"".concat(s.name,"@").concat((o=s.source)!==null&&o!==void 0?o:"","=").concat(Zo(r,s))}),i=[].concat(ce(e),ce(a));return i.length>0&&(t+="#"+i.join("#")),t}function bd(r){var n=md(r);if(!Jn.has(n)){var t={},e=V(r.uniforms),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;i.type==="float"&&i.value!==void 0&&(t[i.name]=i.value)}}catch(s){e.e(s)}finally{e.f()}Jn.set(n,{shape:r,uniformValues:t,slug:n}),Ko.set(n,vd++)}return n}function qn(r){var n;return(n=Ko.get(r))!==null&&n!==void 0?n:-1}function Qo(r){var n=[],t=new Set,e=new Set,a=/mat2 rotate2D\(float angle\)\s*\{[^}]+\}/,i=V(r),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;if(!e.has(o.name)){e.add(o.name);var l=o.glsl;a.test(l)&&(t.has("rotate2D")?l=l.replace(a,""):t.add("rotate2D")),n.push(l)}}}catch(u){i.e(u)}finally{i.f()}return n.join(`
`)}function yd(){return Qo(Array.from(Jn.values()).map(function(r){return r.shape}))}function xd(r){var n=Array.from(Jn.entries());if(n.length===0)return`
float querySDF(int shapeId, vec2 uv, float size) {
  return length(uv) - size;
}
`;var t=n.map(function(e,a){var i=we(e,2),s=i[0],o=i[1].shape,l=or(o,"uv","size",function(u){var d=u.name.replace(/^a_/,"");return r!=null&&r.has(d)?"g_".concat(d):Zo(o,u)});return"    case ".concat(a,": return ").concat(l,"; // ").concat(s)}).join(`
`);return`
float querySDF(int shapeId, vec2 uv, float size) {
  switch (shapeId) {
`.concat(t,`
    default: return length(uv) - size;
  }
}
`)}function Sa(r){return Qo(r)}function An(r){return ce(new Map(r.flatMap(function(n){return n.uniforms}).map(function(n){return[n.name,n]})).values())}function _d(r,n){if(r.length===0)return`
void queryNodeSDF(int shapeId, vec2 uv, float size) {
  context.sdf = length(uv) - size;
  context.inradiusFactor = 1.0;
}
`;var t=function(c){return or(c,"uv","size")},e=function(c){var h,g;return(h=c.inradiusFactorGLSL)!==null&&h!==void 0?h:Le((g=c.inradiusFactor)!==null&&g!==void 0?g:1)};if(r.length===1){var a=r[0];return`
void queryNodeSDF(int shapeId, vec2 uv, float size) {
  context.sdf = `.concat(t(a),`;
  context.inradiusFactor = `).concat(e(a),`;
}
`)}var i=r.map(function(d,c){return"    case ".concat(c,": // ").concat(d.name,`
      context.sdf = `).concat(t(d),`;
      context.inradiusFactor = `).concat(e(d),`;
      break;`)}).join(`
`),s=r[0],o="",l="shapeId";if(n&&n.length>1){var u=n.map(function(d,c){return"    case ".concat(d,": return ").concat(c,"; // ").concat(r[c].name)}).join(`
`);o=`
int globalToLocalShapeId(int globalId) {
  switch (globalId) {
`.concat(u,`
    default: return 0;
  }
}
`),l="globalToLocalShapeId(shapeId)"}return"".concat(o,`
void queryNodeSDF(int shapeId, vec2 uv, float size) {
  switch (`).concat(l,`) {
`).concat(i,`
    default:
      context.sdf = `).concat(t(s),`;
      context.inradiusFactor = `).concat(e(s),`;
  }
}
`)}var bn={right:0,left:1,above:2,below:3,over:4},wn=5,hi=3,Jo=`
float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
float nodeRadiusGraphSpace = nodeSize * u_correctionRatio / u_sizeRatio * 2.0;
float nodeRadiusNDC = nodeRadiusGraphSpace * matrixScaleX;
float nodeRadiusPixels = nodeRadiusNDC * u_resolution.x / 2.0;
`,es=`
mat2 rotate2D(float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return mat2(c, -s, s, c);
}
`,ts=`
vec2 getLabelDirection(float positionMode) {
  if (positionMode < 0.5) return vec2(1.0, 0.0);   // Right
  if (positionMode < 1.5) return vec2(-1.0, 0.0);  // Left
  if (positionMode < 2.5) return vec2(0.0, -1.0);  // Above
  if (positionMode < 3.5) return vec2(0.0, 1.0);   // Below
  return vec2(0.0);                                 // Over (centered)
}
`,Td=`
float sdfBox(vec2 p, vec2 halfSize) {
  vec2 d = abs(p) - halfSize;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
`,Sd=`
float sdfRotatedBox(vec2 p, vec2 halfSize, float angle) {
  float c = cos(-angle);
  float s = sin(-angle);
  vec2 rotatedP = mat2(c, -s, s, c) * p;
  return sdfBox(rotatedP, halfSize);
}
`,Ed=`
float sdfRoundedBox(vec2 p, vec2 halfSize, float radius) {
  vec2 d = abs(p) - halfSize + radius;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
}
`,wd=`
float sdfRoundedRotatedBox(vec2 p, vec2 halfSize, float angle, float radius) {
  float c = cos(-angle);
  float s = sin(-angle);
  vec2 rotatedP = mat2(c, -s, s, c) * p;
  return sdfRoundedBox(rotatedP, halfSize, radius);
}
`,ns=`
vec2 labelBoxCenter(float positionMode, float labelStart, vec2 halfSize, float textHalfY) {
  if (positionMode < 0.5) return vec2(labelStart + halfSize.x, 0.0);    // right
  if (positionMode < 1.5) return vec2(-(labelStart + halfSize.x), 0.0); // left
  if (positionMode < 2.5) return vec2(0.0, -(labelStart + textHalfY));  // above
  if (positionMode < 3.5) return vec2(0.0, labelStart + textHalfY);     // below
  return vec2(0.0);                                                     // over
}
`,Ea=2,mt=`
vec4 readNodeData(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(Ea,`;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  return texelFetch(nodeDataTexture, coord, 0);
}
`),Nt=`
vec4 readNodeFlags(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(Ea,` + 1;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  return texelFetch(nodeDataTexture, coord, 0);
}
`),Ad=`
vec4 readNodeColor(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(Ea,` + 1;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  vec4 texel = texelFetch(nodeDataTexture, coord, 0);
  float r = floor(texel.b / 65536.0);
  float g = floor(mod(texel.b, 65536.0) / 256.0);
  float b = mod(texel.b, 256.0);
  return vec4(r / 255.0, g / 255.0, b / 255.0, texel.a);
}
`),nn=`
vec4 readFrameTexel(sampler2D frameTexture, int frameTextureWidth, int index) {
  ivec2 coord = ivec2(index % frameTextureWidth, index / frameTextureWidth);
  return texelFetch(frameTexture, coord, 0);
}
`;function Rd(r,n){var t=function(s){return or(s,"uv","size")};if(r.length===1)return{code:fi(t(r[0])),multiShape:!1};var e=r.map(function(i,s){return"    case ".concat(n?n[s]:s,": return ").concat(t(i),";")}).join(`
`),a=`
float queryShapeSDF(int shapeId, vec2 uv, float size) {
  switch (shapeId) {
`.concat(e,`
    default: return `).concat(t(r[0]),`;
  }
}
int g_shapeId;
`).concat(fi("queryShapeSDF(g_shapeId, uv, size)"),`
`);return{code:a,multiShape:!0}}function fi(r){return`
float findEdgeDistance(vec2 direction, float size) {
  float lo = 0.0, hi = 2.0;
  for (int i = 0; i < 8; i++) {
    float mid = (lo + hi) * 0.5;
    vec2 uv = direction * mid;
    if (`.concat(r,` < 0.0) lo = mid; else hi = mid;
  }
  return (lo + hi) * 0.5;
}
`)}function Dd(r,n){for(;!{}.hasOwnProperty.call(r,n)&&(r=Xt(r))!==null;);return r}function Zr(){return Zr=typeof Reflect<"u"&&Reflect.get?Reflect.get.bind():function(r,n,t){var e=Dd(r,n);if(e){var a=Object.getOwnPropertyDescriptor(e,n);return a.get?a.get.call(arguments.length<3?r:t):a.value}},Zr.apply(null,arguments)}function Fe(r,n,t,e){var a=Zr(Xt(r.prototype),n,t);return typeof a=="function"?function(i){return a.apply(t,i)}:a}var Cd=1024,kd=1.5,rs=-1,wa=(function(){function r(n,t){var e=arguments.length>2&&arguments[2]!==void 0?arguments[2]:Cd;ye(this,r),I(this,"texture",null),I(this,"dirty",!1),I(this,"dirtyRangeStart",1/0),I(this,"dirtyRangeEnd",-1),I(this,"indexMap",new Map),I(this,"freeIndices",[]),I(this,"nextIndex",0),this.gl=n,this.maxTextureSize=n.getParameter(n.MAX_TEXTURE_SIZE),this.TEXELS_PER_ITEM=t,this.capacity=this.roundUpToPowerOfTwo(e);var a=this.computeTextureDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.data=new Float32Array(this.textureWidth*this.textureHeight*4),this.createTexture()}return xe(r,[{key:"computeTextureDimensions",value:function(t){var e=t*this.TEXELS_PER_ITEM,a=Math.min(e,this.maxTextureSize),i=Math.ceil(e/a);return{width:a,height:i}}},{key:"roundUpToPowerOfTwo",value:function(t){return Math.pow(2,Math.ceil(Math.log2(Math.max(1,t))))}},{key:"createTexture",value:function(){var t=this.gl;this.texture=t.createTexture(),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture),t.texImage2D(t.TEXTURE_2D,0,t.RGBA32F,this.textureWidth,this.textureHeight,0,t.RGBA,t.FLOAT,this.data),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),t.bindTexture(t.TEXTURE_2D,null)}},{key:"resize",value:function(t){if(!(t<=this.capacity)){var e=this.roundUpToPowerOfTwo(Math.ceil(t*kd)),a=this.gl,i=this.computeTextureDimensions(e),s=new Float32Array(i.width*i.height*4);s.set(this.data),this.texture&&a.deleteTexture(this.texture),this.data=s,this.capacity=e,this.textureWidth=i.width,this.textureHeight=i.height,this.createTexture(),this.dirty=!0,this.dirtyRangeStart=0,this.dirtyRangeEnd=this.nextIndex}}},{key:"allocate",value:function(t){var e=this.indexMap.get(t);if(e!==void 0)return e;var a;return this.freeIndices.length>0?a=this.freeIndices.pop():(a=this.nextIndex++,a>=this.capacity&&this.resize(a+1)),this.indexMap.set(t,a),a}},{key:"free",value:function(t){var e=this.indexMap.get(t);if(e!==void 0){this.indexMap.delete(t),this.freeIndices.push(e);for(var a=e*this.TEXELS_PER_ITEM*4,i=0;i<this.TEXELS_PER_ITEM*4;i++)this.data[a+i]=0;this.markDirty(e)}}},{key:"getIndex",value:function(t){var e;return(e=this.indexMap.get(t))!==null&&e!==void 0?e:-1}},{key:"has",value:function(t){return this.indexMap.has(t)}},{key:"markDirty",value:function(t){this.dirty=!0,this.dirtyRangeStart=Math.min(this.dirtyRangeStart,t),this.dirtyRangeEnd=Math.max(this.dirtyRangeEnd,t+1)}},{key:"upload",value:function(){if(!(!this.dirty||!this.texture)){var t=this.gl,e=this.textureWidth;t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture);var a=this.dirtyRangeStart*this.TEXELS_PER_ITEM,i=Math.min(this.dirtyRangeEnd*this.TEXELS_PER_ITEM,this.capacity*this.TEXELS_PER_ITEM);if(a<i)for(var s=Math.floor(a/e),o=Math.floor((i-1)/e),l=s;l<=o;l++){var u=l*e,d=Math.min(u+e,this.capacity*this.TEXELS_PER_ITEM),c=Math.max(a,u),h=Math.min(i,d);if(c<h){var g=c-u,p=h-c,b=this.data.subarray(c*4,h*4);t.texSubImage2D(t.TEXTURE_2D,0,g,l,p,1,t.RGBA,t.FLOAT,b)}}t.bindTexture(t.TEXTURE_2D,null),this.dirty=!1,this.dirtyRangeStart=1/0,this.dirtyRangeEnd=-1}}},{key:"bind",value:function(t){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.texture)}},{key:"getTexture",value:function(){return this.texture}},{key:"getCapacity",value:function(){return this.capacity}},{key:"getTextureWidth",value:function(){return this.textureWidth}},{key:"getTextureHeight",value:function(){return this.textureHeight}},{key:"getTexelsPerItem",value:function(){return this.TEXELS_PER_ITEM}},{key:"getCount",value:function(){return this.indexMap.size}},{key:"getHighWaterMark",value:function(){return this.nextIndex}},{key:"isDirty",value:function(){return this.dirty}},{key:"clear",value:function(){this.indexMap.clear(),this.freeIndices=[],this.nextIndex=0,this.data.fill(0),this.dirty=!0,this.dirtyRangeStart=0,this.dirtyRangeEnd=this.capacity}},{key:"restore",value:function(){this.createTexture(),this.dirty=!1,this.dirtyRangeStart=1/0,this.dirtyRangeEnd=-1}},{key:"kill",value:function(){this.texture&&(this.gl.deleteTexture(this.texture),this.texture=null),this.indexMap.clear(),this.freeIndices=[]}}])})();function et(r){var n={},t={},e=0,a=V(r),i;try{for(a.s();!(i=a.n()).done;){var s=i.value,o=V(s.attributes),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.name.replace(/^a_/,"");d in n||(n[d]=e,t[d]=u,e+=u.size)}}catch(c){o.e(c)}finally{o.f()}}}catch(c){a.e(c)}finally{a.f()}return{floatsPerItem:e,texelsPerItem:Math.max(1,Math.ceil(e/4)),offsets:n,specs:t}}var sr=(function(r){function n(t,e,a){var i;return ye(this,n),i=Ne(this,n,[t,e.texelsPerItem,a]),i.floatsPerItem=e.floatsPerItem,i}return Ge(n,r),xe(n,[{key:"updateAllAttributes",value:function(e,a){var i=this.indexMap.get(e);i===void 0&&(i=this.allocate(e));for(var s=i*this.TEXELS_PER_ITEM*4,o=Math.min(a.length,this.floatsPerItem),l=0;l<o;l++)this.data[s+l]=a[l];this.markDirty(i)}},{key:"updateAllAttributesAtRow",value:function(e,a){e>=this.capacity&&this.resize(e+1);for(var i=e*this.TEXELS_PER_ITEM*4,s=Math.min(a.length,this.floatsPerItem),o=0;o<s;o++)this.data[i+o]=a[o];this.markDirty(e)}}])})(wa);function lr(r,n,t){for(var e=[],a=new Set,i=0;i<r.length;i++){var s=r[i],o=V(s.attributes),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.name.replace(/^a_/,"");if(!a.has(d)){a.add(d);var c=n.offsets[d];if(c!==void 0){var h=t?.get(i);e.push({sourceKey:u.source||d,packedOffset:c,size:u.size,isColor:u.size===4&&!!u.normalized,defaultNum:typeof u.defaultValue=="number"?u.defaultValue:u.defaultValue===!0?1:0,defaultColor:typeof u.defaultValue=="string"?u.defaultValue:"",sourceIndex:i,hasLifecycleHook:!!(h!=null&&h.getAttributeData)})}}}}catch(g){o.e(g)}finally{o.f()}}return e}function ur(r,n,t,e,a,i){t.fill(0);for(var s=0,o=r.length;s<o;s++){var l=r[s],u=l.packedOffset,d=void 0;if(l.hasLifecycleHook){var c=a.get(l.sourceIndex-i);d=c.getAttributeData(n,l.sourceKey),d===null&&(d=n[l.sourceKey])}else d=n[l.sourceKey];if(l.isColor){var h=typeof d=="string"?d:l.defaultColor||e,g=It(h),p=we(g,4),b=p[0],m=p[1],f=p[2],y=p[3];t[u]=b/255,t[u+1]=m/255,t[u+2]=f/255,t[u+3]=y/255}else if(l.size===1)t[u]=typeof d=="number"?d:typeof d=="boolean"?d?1:0:l.defaultNum;else{var x=Array.isArray(d)?d:null;if(x)for(var v=0;v<l.size;v++){var _;t[u+v]=(_=x[v])!==null&&_!==void 0?_:0}}}}var Fn=["r","g","b","a"];function Yt(r,n){var t=r.offsets,e=r.specs,a=r.texelsPerItem,i=r.floatsPerItem,s=Object.keys(t);if(s.length===0||i===0)return{fetchCode:"",varyingAssignments:""};var o=n.varPrefix,l=n.baseTexelExpr,u=n.textureWidthUniform,d=n.textureSamplerUniform,c=n.outputPrefix,h=c===void 0?"v_":c,g=[];g.push("  int ".concat(o,"BaseTexel = ").concat(l,";")),g.push("");for(var p=0;p<a;p++)g.push("  ivec2 ".concat(o,"Coord").concat(p," = ivec2((").concat(o,"BaseTexel + ").concat(p,") % ").concat(u,", (").concat(o,"BaseTexel + ").concat(p,") / ").concat(u,");")),g.push("  vec4 ".concat(o,"Texel").concat(p," = texelFetch(").concat(d,", ").concat(o,"Coord").concat(p,", 0);"));g.push("");for(var b=[],m=function(){var v=y[f],_=e[v],T=t[v],w=Math.floor(T/4),E=T%4,C="".concat(o,"Texel").concat(w),R="".concat(o,"Texel").concat(w+1),G="".concat(o,"Fetched_").concat(v);if(_.size===1)g.push("  float ".concat(G," = ").concat(C,".").concat(Fn[E],";"));else if(_.size===4&&E===0)g.push("  vec4 ".concat(G," = ").concat(C,";"));else{var D=E+_.size;if(D<=4){var S="vec".concat(_.size),N=Fn.slice(E,D).join("");g.push("  ".concat(S," ").concat(G," = ").concat(C,".").concat(N,";"))}else{var z=_.size===4?"vec4":"vec".concat(_.size),L=Fn.slice(E).map(function(P){return"".concat(C,".").concat(P)}),A=Fn.slice(0,D-4).map(function(P){return"".concat(R,".").concat(P)}),F=[].concat(ce(L),ce(A)).join(", ");g.push("  ".concat(z," ").concat(G," = ").concat(z,"(").concat(F,");"))}}b.push("  ".concat(h).concat(v," = ").concat(G,";"))},f=0,y=s;f<y.length;f++)m();return{fetchCode:g.join(`
`),varyingAssignments:b.join(`
`)}}function Aa(r,n,t){if(!(!n||t.type==="sampler2D"))switch(t.type){case"float":r.uniform1f(n,t.value);break;case"int":case"bool":r.uniform1i(n,t.value);break;case"vec2":r.uniform2fv(n,t.value);break;case"vec3":r.uniform3fv(n,t.value);break;case"vec4":r.uniform4fv(n,t.value);break;case"mat3":r.uniformMatrix3fv(n,!1,t.value);break;case"mat4":r.uniformMatrix4fv(n,!1,t.value);break}}var Ld=I(I(I(I(I(I(I(I({},WebGL2RenderingContext.BOOL,1),WebGL2RenderingContext.BYTE,1),WebGL2RenderingContext.UNSIGNED_BYTE,1),WebGL2RenderingContext.SHORT,2),WebGL2RenderingContext.UNSIGNED_SHORT,2),WebGL2RenderingContext.INT,4),WebGL2RenderingContext.UNSIGNED_INT,4),WebGL2RenderingContext.FLOAT,4);function Nn(r){var n=r.match(/^(#version[^\n]*\n)/);return n?n[1]+`#define PICKING_MODE
`+r.slice(n[1].length):`#define PICKING_MODE
`+r}var St=(function(){function r(n,t,e){ye(this,r),I(this,"floats",new Float32Array),I(this,"ints",new Uint32Array),I(this,"constantArray",new Float32Array),I(this,"capacity",0),I(this,"verticesCount",0),I(this,"bufferGeneration",0),I(this,"uploadedGeneration",new Map),I(this,"constantBufferGeneration",0),I(this,"uploadedConstantGeneration",new Map),I(this,"renderOffset",0),I(this,"renderCount",-1),I(this,"debugStats",{drawCalls:0,verticesDrawn:0,bufferUploadBytes:0}),I(this,"shadersLogged",!1),I(this,"pickProgram",null);var a=this.getDefinition();if(this.VERTICES=a.VERTICES,this.VERTEX_SHADER_SOURCE=a.VERTEX_SHADER_SOURCE,this.FRAGMENT_SHADER_SOURCE=a.FRAGMENT_SHADER_SOURCE,this.UNIFORMS=a.UNIFORMS,this.ATTRIBUTES=a.ATTRIBUTES,this.METHOD=a.METHOD,this.CONSTANT_ATTRIBUTES="CONSTANT_ATTRIBUTES"in a?a.CONSTANT_ATTRIBUTES:[],this.CONSTANT_DATA="CONSTANT_DATA"in a?a.CONSTANT_DATA:[],this.isInstanced="CONSTANT_ATTRIBUTES"in a,this.ATTRIBUTES_ITEMS_COUNT=Sr(this.ATTRIBUTES),this.STRIDE=this.VERTICES*this.ATTRIBUTES_ITEMS_COUNT,this.renderer=e,this.normalProgram=this.getProgramInfo("normal",n,a.VERTEX_SHADER_SOURCE,a.FRAGMENT_SHADER_SOURCE,null),this.pickProgram=this.getProgramInfo("pick",n,Nn(a.VERTEX_SHADER_SOURCE),Nn(a.FRAGMENT_SHADER_SOURCE),null),this.isInstanced){var i=Sr(this.CONSTANT_ATTRIBUTES);if(this.CONSTANT_DATA.length!==this.VERTICES)throw new Error("Program: error while getting constant data (expected ".concat(this.VERTICES," items, received ").concat(this.CONSTANT_DATA.length," instead)"));this.constantArray=new Float32Array(this.CONSTANT_DATA.length*i);for(var s=0;s<this.CONSTANT_DATA.length;s++){var o=this.CONSTANT_DATA[s];if(o.length!==i)throw new Error("Program: error while getting constant data (one vector has ".concat(o.length," items instead of ").concat(i,")"));for(var l=0;l<o.length;l++)this.constantArray[s*i+l]=o[l]}this.STRIDE=this.ATTRIBUTES_ITEMS_COUNT}}return xe(r,[{key:"kill",value:function(){ci(this.normalProgram),this.pickProgram&&ci(this.pickProgram)}},{key:"resetDebugStats",value:function(){this.debugStats.drawCalls=0,this.debugStats.verticesDrawn=0,this.debugStats.bufferUploadBytes=0}},{key:"getProgramInfo",value:function(t,e,a,i,s){var o=e.createBuffer();if(o===null)throw new Error("Program: error while creating the WebGL buffer.");var l=xa(e,a),u=_a(e,i),d=Ta(e,[l,u]),c={};this.UNIFORMS.forEach(function(p){var b=e.getUniformLocation(d,p);b&&(c[p]=b)});var h={};this.ATTRIBUTES.forEach(function(p){h[p.name]=e.getAttribLocation(d,p.name)});var g;if(this.isInstanced&&(this.CONSTANT_ATTRIBUTES.forEach(function(p){h[p.name]=e.getAttribLocation(d,p.name)}),g=e.createBuffer(),g===null))throw new Error("Program: error while creating the WebGL constant buffer.");return{name:t,program:d,gl:e,frameBuffer:s,buffer:o,constantBuffer:g||{},uniformLocations:c,attributeLocations:h,isPicking:t==="pick",vertexShader:l,fragmentShader:u}}},{key:"bindProgram",value:function(t){var e=this,a=0,i=t.gl,s=t.buffer;if(this.isInstanced){if(i.bindBuffer(i.ARRAY_BUFFER,t.constantBuffer),a=0,this.CONSTANT_ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a,!1)}),this.uploadedConstantGeneration.get(t.constantBuffer)!==this.constantBufferGeneration){var l;i.bufferData(i.ARRAY_BUFFER,this.constantArray,i.STATIC_DRAW),this.uploadedConstantGeneration.set(t.constantBuffer,this.constantBufferGeneration),(l=this.renderer)!==null&&l!==void 0&&l.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.constantArray.byteLength)}if(i.bindBuffer(i.ARRAY_BUFFER,t.buffer),a=this.renderOffset*this.ATTRIBUTES_ITEMS_COUNT*Float32Array.BYTES_PER_ELEMENT,this.ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a,!0)}),this.uploadedGeneration.get(s)!==this.bufferGeneration){var u;i.bufferData(i.ARRAY_BUFFER,this.floats,i.DYNAMIC_DRAW),this.uploadedGeneration.set(s,this.bufferGeneration),(u=this.renderer)!==null&&u!==void 0&&u.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.floats.byteLength)}}else if(i.bindBuffer(i.ARRAY_BUFFER,s),a=0,this.ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a)}),this.uploadedGeneration.get(s)!==this.bufferGeneration){var o;i.bufferData(i.ARRAY_BUFFER,this.floats,i.DYNAMIC_DRAW),this.uploadedGeneration.set(s,this.bufferGeneration),(o=this.renderer)!==null&&o!==void 0&&o.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.floats.byteLength)}i.bindBuffer(i.ARRAY_BUFFER,null)}},{key:"unbindProgram",value:function(t){var e=this;this.isInstanced?(this.CONSTANT_ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t,!1)}),this.ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t,!0)})):this.ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t)})}},{key:"bindAttribute",value:function(t,e,a,i){var s=Ld[t.type];if(typeof s!="number")throw new Error('Program.bind: yet unsupported attribute type "'.concat(t.type,'"'));var o=e.attributeLocations[t.name],l=e.gl;if(o!==-1){l.enableVertexAttribArray(o);var u=this.isInstanced?(i?this.ATTRIBUTES_ITEMS_COUNT:Sr(this.CONSTANT_ATTRIBUTES))*Float32Array.BYTES_PER_ELEMENT:this.ATTRIBUTES_ITEMS_COUNT*Float32Array.BYTES_PER_ELEMENT;l.vertexAttribPointer(o,t.size,t.type,t.normalized||!1,u,a),this.isInstanced&&i&&l.vertexAttribDivisor(o,1)}return t.size*s}},{key:"unbindAttribute",value:function(t,e,a){var i=e.attributeLocations[t.name],s=e.gl;i!==-1&&(s.disableVertexAttribArray(i),this.isInstanced&&a&&s.vertexAttribDivisor(i,0))}},{key:"reallocate",value:function(t){t!==this.capacity&&(this.capacity=t,this.verticesCount=this.VERTICES*t,this.floats=new Float32Array(this.isInstanced?this.capacity*this.ATTRIBUTES_ITEMS_COUNT:this.verticesCount*this.ATTRIBUTES_ITEMS_COUNT),this.ints=new Uint32Array(this.floats.buffer),this.invalidateBuffers())}},{key:"invalidateBuffers",value:function(){this.bufferGeneration++,this.constantBufferGeneration++}},{key:"hasNothingToRender",value:function(){return this.verticesCount===0}},{key:"setTypedUniform",value:function(t,e){var a;Aa(e.gl,(a=e.uniformLocations[t.name])!==null&&a!==void 0?a:null,t)}},{key:"renderProgram",value:function(t,e){var a=e.gl,i=e.program,s=e.isPicking;s?a.disable(a.BLEND):a.enable(a.BLEND),a.useProgram(i),this.setUniforms(t,e),this.drawWebGL(this.METHOD,e)}},{key:"render",value:function(t,e,a){var i;if(!this.shadersLogged&&(i=this.renderer)!==null&&i!==void 0&&i.getSetting("DEBUG_logShaders")&&(this.shadersLogged=!0,console.log("[sigma] DEBUG_logShaders: ".concat(this.constructor.name),{normal:{vertexShaderSource:this.VERTEX_SHADER_SOURCE,fragmentShaderSource:this.FRAGMENT_SHADER_SOURCE},pick:{vertexShaderSource:Nn(this.VERTEX_SHADER_SOURCE),fragmentShaderSource:Nn(this.FRAGMENT_SHADER_SOURCE)}})),!this.hasNothingToRender()){this.renderOffset=e??0,this.renderCount=a??-1;var s=this.normalProgram.gl;if(s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,t.width*t.pixelRatio,t.height*t.pixelRatio),this.bindProgram(this.normalProgram),this.renderProgram(t,this.normalProgram),this.unbindProgram(this.normalProgram),this.pickProgram&&t.pickingFrameBuffer){var o=Math.ceil(t.width*t.pixelRatio/t.downSizingRatio),l=Math.ceil(t.height*t.pixelRatio/t.downSizingRatio);s.bindFramebuffer(s.FRAMEBUFFER,t.pickingFrameBuffer),s.viewport(0,0,o,l),this.bindProgram(this.pickProgram),this.renderProgram(t,this.pickProgram),this.unbindProgram(this.pickProgram),s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,t.width*t.pixelRatio,t.height*t.pixelRatio)}}}},{key:"drawWebGL",value:function(t,e){var a,i=e.gl,s=this.renderCount>=0?this.renderCount:this.capacity;(a=this.renderer)!==null&&a!==void 0&&a.getSetting("DEBUG_logRenderStats")&&(this.debugStats.drawCalls++,this.debugStats.verticesDrawn+=s*this.VERTICES),this.isInstanced?i.drawArraysInstanced(t,0,this.VERTICES,s):i.drawArrays(t,this.renderOffset*this.VERTICES,s*this.VERTICES)}}])})(),Ct=2,Ra=7,Pd={below:0,above:1,left:2,right:3};function Id(){var r=`#version 300 es
precision highp float;

uniform mat3 u_matrix;
uniform vec2 u_resolution;
uniform float u_labelPixelSnapping;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
uniform float u_pixelRatio;
uniform float u_labelMargin;
uniform float u_zoomLabelSizeRatio;

uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_nodeFrameTexture;
uniform int u_nodeFrameTextureWidth;

// Atlas size is fixed at 2048×2048 — matches AttachmentManager.ATLAS_SIZE.
uniform sampler2D u_atlasTexture;
const vec2 u_atlasSize = vec2(2048.0);

// Per-instance
in float a_nodeIndex;           // node-data texture index
in vec4 a_atlasRect;            // x, y, width, height in atlas pixels
in vec2 a_attachmentSize;       // attachment dimensions (CSS px)
in float a_positionMode;        // label position: 0=right 1=left 2=above 3=below 4=over
in float a_attachmentPlacement; // 0=below 1=above 2=left 3=right (relative to label)
in float a_labelWidth;          // label width (CSS px)
in float a_labelHeight;         // label height: font line box (CSS px)
in float a_textHeight;          // actual glyph height (CSS px)
in float a_labelAngle;          // label rotation angle (radians)

// Per-vertex (constant)
in vec2 a_quadCorner;           // [-1,-1], [1,-1], [-1,1], [1,1]

out vec2 v_texCoord;

`.concat(mt,`
`).concat(Nt,`
`).concat(nn,`
`).concat(ns,`
`).concat(es,`

void main() {
  int nodeIdx = int(a_nodeIndex);

  // Node data: (x, y, size, shapeId).
  vec4 nodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  vec2 nodePos = nodeData.xy;
  float nodeSize = nodeData.z;

  // Normalized edge distance from the shared frame texture (the frame-pass ran
  // the SDF search once; we just read the result).
  float edgeDist = readFrameTexel(u_nodeFrameTexture, u_nodeFrameTextureWidth, nodeIdx).r;

  // Per-node label rotation alignment: 0 = viewport, 1 = label turns with camera.
  float labelRotation = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx).g;

  vec3 nodeClip = u_matrix * vec3(nodePos, 1.0);

  // Node radius in physical pixels (matches label/background).
  float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
  float nodeRadiusGraphSpace = nodeSize * u_correctionRatio / u_sizeRatio * 2.0;
  float nodeRadiusPixels = nodeRadiusGraphSpace * matrixScaleX * u_resolution.x / 2.0;

  // CSS-px inputs -> physical px, scaled by the zoom-dependent label ratio, so
  // the attachment stays glued to the label box exactly as the label scales.
  float zoomScale = u_zoomLabelSizeRatio;
  vec2 labelHalf = vec2(a_labelWidth, a_labelHeight) * 0.5 * zoomScale * u_pixelRatio;
  vec2 attachHalf = a_attachmentSize * 0.5 * zoomScale * u_pixelRatio;
  float gap = `).concat(Ct.toFixed(1),` * zoomScale * u_pixelRatio;
  float labelMargin = u_labelMargin * zoomScale * u_pixelRatio;

  // Graph-aligned labels add the camera angle so the attachment orbits with the box.
  mat2 labelRotMat = rotate2D(a_labelAngle - labelRotation * u_cameraAngle);

  // Label box center relative to the node center (pre-rotation). The shape-aware
  // edge distance comes from the frame texture, so placement matches the label.
  vec2 boxCenter = vec2(0.0);
  if (a_positionMode < 4.0) {
    float labelStart = nodeRadiusPixels * edgeDist + labelMargin;
    float textHalf = a_textHeight * 0.5 * zoomScale * u_pixelRatio;
    boxCenter = labelBoxCenter(a_positionMode, labelStart, labelHalf, textHalf);
  }

  // Horizontal anchor of below/above attachments tracks the label position, so
  // the attachment hangs from the label edge nearest the node (or is centered
  // when the label itself is node-centered): right->left, left->right, else center.
  float anchorX = 0.0;
  if (a_positionMode < 0.5) anchorX = -labelHalf.x + attachHalf.x;       // right label
  else if (a_positionMode < 1.5) anchorX = labelHalf.x - attachHalf.x;   // left label

  // Attachment center relative to the box (pre-rotation, Y-down). This offset
  // depends only on the box, the gap and the attachment size — never the shape.
  vec2 attachCenter;
  if (a_attachmentPlacement < 0.5) {
    // below
    attachCenter = boxCenter + vec2(anchorX, labelHalf.y + gap + attachHalf.y);
  } else if (a_attachmentPlacement < 1.5) {
    // above
    attachCenter = boxCenter + vec2(anchorX, -(labelHalf.y + gap + attachHalf.y));
  } else if (a_attachmentPlacement < 2.5) {
    // left, top-aligned
    attachCenter = boxCenter + vec2(-(labelHalf.x + gap + attachHalf.x), -labelHalf.y + attachHalf.y);
  } else {
    // right, top-aligned
    attachCenter = boxCenter + vec2(labelHalf.x + gap + attachHalf.x, -labelHalf.y + attachHalf.y);
  }

  // Rotate the whole assembly by the label angle, around the node center.
  vec2 rotatedCenter = labelRotMat * attachCenter;
  vec2 cornerOffset = labelRotMat * (a_quadCorner * attachHalf);

  // Node center in screen px (Y-down).
  vec2 nodeScreen = vec2(
    (nodeClip.x + 1.0) * u_resolution.x,
    (1.0 - nodeClip.y) * u_resolution.y
  ) * 0.5;

  // Snap node center to the pixel grid so label/backdrop/attachment move as one.
  vec2 snapDelta = (round(nodeScreen) - nodeScreen) * u_labelPixelSnapping;

  // Snap the quad's top-left to integer pixels so atlas texels map 1:1.
  vec2 centerScreen = nodeScreen + rotatedCenter + snapDelta;
  vec2 topLeft = centerScreen - attachHalf;
  topLeft = mix(topLeft, round(topLeft), u_labelPixelSnapping);
  centerScreen = topLeft + attachHalf;

  vec2 vertexScreen = centerScreen + cornerOffset;
  gl_Position = vec4(
    vertexScreen.x * 2.0 / u_resolution.x - 1.0,
    1.0 - vertexScreen.y * 2.0 / u_resolution.y,
    0.0, 1.0
  );

  vec2 texOrigin = a_atlasRect.xy / u_atlasSize;
  vec2 texSize = a_atlasRect.zw / u_atlasSize;
  vec2 uv = (a_quadCorner + 1.0) / 2.0;
  v_texCoord = texOrigin + uv * texSize;
}
`);return r}var Fd=`#version 300 es
precision highp float;

uniform sampler2D u_atlasTexture;

in vec2 v_texCoord;

layout(location = 0) out vec4 fragColor;
#ifdef PICKING_MODE
layout(location = 1) out vec4 pickColor;
#endif

void main() {
  // Canvas textures are premultiplied; output directly for (ONE, 1-SRC_ALPHA) blending
  vec4 color = texture(u_atlasTexture, v_texCoord);
  if (color.a < 0.01) discard;
  fragColor = color;
#ifdef PICKING_MODE
  pickColor = vec4(0.0); // Attachments are not pickable
#endif
}
`;function Nd(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:wn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=Id(),c=Fd,h=(function(g){function p(){var b;ye(this,p);for(var m=arguments.length,f=new Array(m),y=0;y<m;y++)f[y]=arguments[y];return b=Ne(this,p,[].concat(f)),I(b,"totalCount",0),I(b,"bufferCapacity",0),b}return Ge(p,g),xe(p,[{key:"getDefinition",value:function(){var m=WebGL2RenderingContext,f=m.FLOAT,y=m.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:c,METHOD:y,UNIFORMS:["u_matrix","u_resolution","u_labelPixelSnapping","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_atlasTexture"],ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:f},{name:"a_atlasRect",size:4,type:f},{name:"a_attachmentSize",size:2,type:f},{name:"a_positionMode",size:1,type:f},{name:"a_attachmentPlacement",size:1,type:f},{name:"a_labelWidth",size:1,type:f},{name:"a_labelHeight",size:1,type:f},{name:"a_textHeight",size:1,type:f},{name:"a_labelAngle",size:1,type:f}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:f}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processAttachment",value:function(m,f){var y=this.floats,x=m*this.STRIDE;y[x++]=f.nodeIndex,y[x++]=f.atlasX,y[x++]=f.atlasY,y[x++]=f.atlasW,y[x++]=f.atlasH,y[x++]=f.attachWidth,y[x++]=f.attachHeight,y[x++]=f.positionMode,y[x++]=f.attachmentPlacement,y[x++]=f.labelWidth,y[x++]=f.labelHeight,y[x++]=f.textHeight,y[x++]=f.labelAngle}},{key:"setUniforms",value:function(m,f){var y=f.gl,x=f.uniformLocations;y.uniformMatrix3fv(x.u_matrix,!1,m.matrix),y.uniform2f(x.u_resolution,m.width*m.pixelRatio,m.height*m.pixelRatio),y.uniform1f(x.u_labelPixelSnapping,m.labelPixelSnapping),y.uniform1f(x.u_sizeRatio,m.sizeRatio),y.uniform1f(x.u_correctionRatio,m.correctionRatio),y.uniform1f(x.u_cameraAngle,m.cameraAngle),y.uniform1f(x.u_pixelRatio,m.pixelRatio),y.uniform1f(x.u_labelMargin,p.labelMargin),y.uniform1f(x.u_zoomLabelSizeRatio,1/u(m.zoomRatio)),y.uniform1i(x.u_nodeDataTexture,m.nodeDataTextureUnit),y.uniform1i(x.u_nodeDataTextureWidth,m.nodeDataTextureWidth),y.uniform1i(x.u_nodeFrameTexture,m.nodeFrameTextureUnit),y.uniform1i(x.u_nodeFrameTextureWidth,m.nodeFrameTextureWidth),y.uniform1i(x.u_atlasTexture,Ra)}},{key:"reallocateAttachments",value:function(m){this.totalCount=m,m>this.bufferCapacity&&(this.bufferCapacity=Math.max(m,Math.ceil(this.bufferCapacity*1.5)||10),Fe(p,"reallocate",this)([this.bufferCapacity]))}},{key:"hasNothingToRender",value:function(){return this.totalCount===0}},{key:"drawWebGL",value:function(m,f){var y=f.gl;this.totalCount!==0&&y.drawArraysInstanced(m,0,this.VERTICES,this.totalCount)}}])})(St);return I(h,"labelMargin",l),new h(r,n,t)}var _t=5;function dr(r,n){return[].concat(ce(n),ce(r.map(function(t){var e;return{attributes:(e=t.attributes)!==null&&e!==void 0?e:[]}})))}function rn(r,n){var t=et(dr(r,n)),e=new Set(r.flatMap(function(u){var d;return(d=u.attributes)!==null&&d!==void 0?d:[]}).map(function(u){return u.name.replace(/^a_/,"")})),a={},i={},s=V(e),o;try{for(s.s();!(o=s.n()).done;){var l=o.value;a[l]=t.offsets[l],i[l]=t.specs[l]}}catch(u){s.e(u)}finally{s.f()}return Y(Y({},t),{},{offsets:a,specs:i})}function Gd(r,n){var t=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_pickingPadding","u_nodeDataTexture","u_layerAttributeTexture"]),e=new Set,a=r.flatMap(function(g){return g.uniforms}).filter(function(g){return t.has(g.name)||e.has(g.name)?!1:(e.add(g.name),!0)}).map(function(g){return"uniform ".concat(g.type," ").concat(g.name,";")}).join(`
`),i=n.flatMap(function(g){return g.uniforms}).filter(function(g){return t.has(g.name)||e.has(g.name)?!1:(e.add(g.name),!0)}).map(function(g){return"uniform ".concat(g.type," ").concat(g.name,";")}).join(`
`),s=dr(r,n),o=new Set,l=s.flatMap(function(g){return g.attributes}).filter(function(g){var p=g.name.replace(/^a_/,"");return o.has(p)?!1:(o.add(p),!0)}).map(function(g){var p=g.name.replace(/^a_/,""),b=g.size===1?"float":"vec".concat(g.size);return"out ".concat(b," v_").concat(p,";")}).join(`
`),u=Yt(et(s),{varPrefix:"layer",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),d=u.fetchCode,c=u.varyingAssignments,h=`#version 300 es

// Standard node attributes (per instance) - minimal buffer usage
in float a_nodeIndex;  // Index into node data texture AND layer attribute texture
in vec4 a_id;          // Node ID for picking
in float a_opacity;    // Node opacity, applied once to the final fragment

// Constant attributes (per vertex, same for all instances)
in vec2 a_quadCorner;  // (-1,-1), (1,-1), (1,1), (-1,1) for quad corners

// Standard uniforms
uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
#ifdef PICKING_MODE
uniform float u_pickingPadding;
#endif
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;

// Layer attribute texture uniforms
uniform sampler2D u_layerAttributeTexture;
uniform int u_layerAttributeTextureWidth;
uniform int u_layerAttributeTexelsPerNode;

`.concat(a,`
`).concat(i,`

// Standard varyings
out vec2 v_uv;                    // Normalized coordinates [-1, 1]
out vec4 v_id;
out float v_opacity;
out float v_antialiasingWidth;    // Width for antialiasing in UV space
out float v_pixelSize;            // Node size in pixels (for pixel-mode borders)
out float v_pixelToUV;            // Conversion factor: multiply by this to convert screen pixels to UV units
out float v_shapeId;              // Shape ID for multi-shape programs

// Layer varyings
`).concat(l,`

// Node-data fetch helpers (geometry texel + rotation-flags texel)
`).concat(mt,`
`).concat(Nt,`

void main() {
  // Fetch node geometry: vec4(x, y, size, shapeId).
  int nodeIdx = int(a_nodeIndex);

  // Hidden nodes are flagged with a negative row by NodeProgram.process(). Push
  // the whole quad outside the clip volume: every vertex lands at the same
  // out-of-range position, so the primitive is fully clipped and rasterizes
  // nothing — neither to the frame buffer nor to the picking buffer.
  if (nodeIdx < 0) {
    gl_Position = vec4(2.0, 0.0, 0.0, 1.0);
    v_id = vec4(0.0);
    return;
  }

  vec4 nodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  vec2 a_position = nodeData.xy;
  float a_size = nodeData.z;
  v_shapeId = nodeData.w;  // Pass shape ID to fragment shader

  // Per-node rotation alignment: 0 = viewport (screen-upright), 1 = graph.
  float nodeRotation = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx).r;

`).concat(d,`

  // Calculate the actual size in pixels
  float size = a_size * u_correctionRatio / u_sizeRatio * 2.0;

  // In PICKING_MODE, inflate the quad by nodePickingPadding pixels on each side
  #ifdef PICKING_MODE
    float paddedSize = size + u_pickingPadding * u_correctionRatio;
    vec2 offset = a_quadCorner * paddedSize;
  #else
    vec2 offset = a_quadCorner * size;
  #endif
  // Counter-rotate the quad offset so viewport-aligned nodes stay upright as the
  // camera turns. Graph-aligned nodes (nodeRotation=1) skip it and turn with the
  // camera. The angle scales by (1 - nodeRotation) so both fall out of one path.
  {
    float ca = u_cameraAngle * (1.0 - nodeRotation);
    float c = cos(ca);
    float s = sin(ca);
    offset = mat2(c, s, -s, c) * offset;
  }
  vec2 position = a_position + offset;

  gl_Position = vec4(
    (u_matrix * vec3(position, 1)).xy,
    0,
    1
  );

  // In PICKING_MODE, UV is scaled beyond [-1, 1] to match the inflated quad
  #ifdef PICKING_MODE
    v_uv = a_quadCorner * (paddedSize / size);
  #else
    v_uv = a_quadCorner;
  #endif

  // Pass ID to fragment shader
  v_id = a_id;
  v_opacity = a_opacity;

  // Pass pixel size for layers that need pixel-mode calculations
  // Multiply by 2 because 'size' is half-width (offset from center), not full diameter
  v_pixelSize = size * 2.0;

  // Conversion factor from screen pixels to UV units
  // Same derivation as v_antialiasingWidth which represents ~1 pixel in UV space
  // P pixels in UV space = P * u_correctionRatio / size
  v_pixelToUV = u_correctionRatio / size;

  // We use an antialiasing width of 1px (so v_pixelToUV)
  v_antialiasingWidth = v_pixelToUV;

  // Pass layer attributes to fragment shader (fetched from texture)
`).concat(c,`
}
`);return h}function zd(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:!0,a=n.map(function(p,b){var m="layer_".concat(p.name),f=[].concat(ce(p.attributes.map(function(y){return"v_".concat(y.name.replace(/^a_/,""))})),ce(p.uniforms.map(function(y){return y.name}))).join(", ");return"  // Layer ".concat(b+1,": ").concat(p.name,`
  color = blendOver(color, `).concat(m,"(").concat(f,"));")}).join(`

`),i=new Set(["u_correctionRatio"]),s=new Set,o=r.flatMap(function(p){return p.uniforms}).filter(function(p){return i.has(p.name)||s.has(p.name)?!1:(s.add(p.name),!0)}).map(function(p){return"uniform ".concat(p.type," ").concat(p.name,";")}).join(`
`),l=n.flatMap(function(p){return p.uniforms}).filter(function(p){return i.has(p.name)||s.has(p.name)?!1:(s.add(p.name),!0)}).map(function(p){return"uniform ".concat(p.type," ").concat(p.name,";")}).join(`
`),u=new Set,d=dr(r,n).flatMap(function(p){return p.attributes}).filter(function(p){var b=p.name.replace(/^a_/,"");return u.has(b)?!1:(u.add(b),!0)}).map(function(p){var b=p.name.replace(/^a_/,""),m=p.size===1?"float":"vec".concat(p.size);return"in ".concat(m," v_").concat(b,";")}).join(`
`),c=Sa(r),h=_d(r,t),g=`#version 300 es
precision highp float;

// Standard varyings
in vec2 v_uv;
in vec4 v_id;
in float v_opacity;
in float v_antialiasingWidth;
in float v_pixelSize;
in float v_pixelToUV;
in float v_shapeId;  // Shape ID for multi-shape programs

// Standard uniforms (needed for some layer calculations like pixel-mode borders)
uniform float u_correctionRatio;
#ifdef PICKING_MODE
uniform float u_pickingPadding;
#endif

// Shape uniforms
`.concat(o,`

// Layer uniforms
`).concat(l,`

// Layer varyings
`).concat(d,`

// Fragment output (single target - picking handled via separate pass)
out vec4 fragColor;

// LayerContext struct - provides rendering context to all layers
struct LayerContext {
  float sdf;             // Signed distance from shape boundary (negative inside)
  vec2 uv;               // UV coordinates [-1, 1], center at (0,0)
  float shapeSize;       // Effective shape size (~diameter) in UV space (1.0 - aaWidth)
  float shapeHalfSize;   // Effective shape half size (~radius) in UV space
  float pixelSize;       // Node full size (~diameter) in screen pixels
  float aaWidth;         // Anti-aliasing width for smooth transitions
  float correctionRatio; // Scaling factor for consistent rendering across zoom levels
  float pixelToUV;       // Conversion factor: multiply screen pixels by this to get UV units
  float inradiusFactor;  // Ratio of inradius to circumradius (shape depth factor)
};

LayerContext context;  // Global instance, populated before layer calls

// Alpha "over" compositing for layer blending
vec4 blendOver(vec4 bg, vec4 fg) {
  float a = fg.a;
  return vec4(mix(bg.rgb, fg.rgb, a), bg.a + a * (1.0 - bg.a));
}

// SDF shape functions
`).concat(c,`

// Shape selector function (sets context.sdf and context.inradiusFactor)
`).concat(h,`

// Layer functions
`).concat(n.map(function(p){return p.glsl}).join(`

`),`

void main() {
  // 1. Setup LayerContext (available to all layer functions)
  context.shapeSize = 1.0 - v_antialiasingWidth;
  context.shapeHalfSize = context.shapeSize * 0.5;
  context.pixelSize = v_pixelSize;
  context.uv = v_uv;
  context.aaWidth = v_antialiasingWidth;
  context.correctionRatio = u_correctionRatio;
  context.pixelToUV = v_pixelToUV;

  // Query shape SDF based on shapeId (sets context.sdf and context.inradiusFactor)
  queryNodeSDF(int(v_shapeId), v_uv, context.shapeSize);

  // 2. Early discard for pixels fully outside the shape (with AA margin)
  // In PICKING_MODE, allow extra fragments up to the picking padding distance
  #ifdef PICKING_MODE
    if (context.sdf > u_pickingPadding * v_pixelToUV + context.aaWidth) discard;
  #else
    if (context.sdf > context.aaWidth) discard;
  #endif

  // 3. Apply layers sequentially with "over" compositing
  vec4 color = vec4(0.0);

`).concat(a,`

  #ifdef PICKING_MODE
    // Picking pass: output node ID for pixels within the picking area.
    if (context.sdf > u_pickingPadding * v_pixelToUV) discard;
    fragColor = v_id;
  #else
`).concat(e?`    // Visual pass: apply antialiasing at shape boundary, node opacity once
    // smoothstep provides smooth transition from opaque to transparent
    float alpha = smoothstep(context.aaWidth, -context.aaWidth, context.sdf) * v_opacity;`:`    // Visual pass: hard-edged (no anti-aliasing gradient) shape boundary, node opacity applied once
    float alpha = (context.sdf < 0.0 ? 1.0 : 0.0) * v_opacity;`,`
    // Mix with transparent to fade both color AND alpha together (avoids bright halo)
    fragColor = mix(vec4(0.0), color, alpha);
  #endif
}
`);return g}function Md(r,n){var t=new Set;return t.add("u_matrix"),t.add("u_sizeRatio"),t.add("u_correctionRatio"),t.add("u_cameraAngle"),t.add("u_pickingPadding"),t.add("u_nodeDataTexture"),t.add("u_nodeDataTextureWidth"),t.add("u_layerAttributeTexture"),t.add("u_layerAttributeTextureWidth"),t.add("u_layerAttributeTexelsPerNode"),r.forEach(function(e){e.uniforms.forEach(function(a){return t.add(a.name)})}),n.forEach(function(e){e.uniforms.forEach(function(a){return t.add(a.name)})}),Array.from(t)}function Wd(r){var n=WebGL2RenderingContext,t=n.UNSIGNED_BYTE,e=n.FLOAT;return[{name:"a_nodeIndex",size:1,type:e},{name:"a_id",size:4,type:t,normalized:!0},{name:"a_opacity",size:1,type:e}]}function gi(r){var n=r.shapes,t=r.layers,e=r.shapeGlobalIds,a=r.antialias,i=a===void 0?!0:a;return{vertexShader:Gd(n,t),fragmentShader:zd(n,t,e,i),uniforms:Md(n,t),attributes:Wd()}}function as(r,n,t){var e=rn(r,n),a=e.specs;return Object.keys(a).map(function(i){return"flat ".concat(t," ").concat(a[i].size===1?"float":"vec".concat(a[i].size)," v_").concat(i,";")}).join(`
`)}function Bd(r){var n,t,e=r.shapes,a=r.layers,i=r.shapeGlobalIds,s=Yt(rn(e,a),{varPrefix:"nodeAttr",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),o=e.length===1?"float inradiusFactor = ".concat(Le((n=e[0].inradiusFactor)!==null&&n!==void 0?n:1),";"):"float inradiusFactor = ".concat(Le((t=e[0].inradiusFactor)!==null&&t!==void 0?t:1),`;
  switch (int(shapeId)) {
`).concat(e.map(function(u,d){var c,h=i?i[d]:d;return"    case ".concat(h,": inradiusFactor = ").concat(Le((c=u.inradiusFactor)!==null&&c!==void 0?c:1),"; break;")}).join(`
`),`
    default: break;
  }`),l=`#version 300 es

in float a_nodeIndex;
in float a_labelWidth;
in float a_labelHeight;
in float a_textHeight;
in float a_positionMode;
in float a_labelAngle;
in vec4 a_backdropColor;
in vec4 a_backdropShadowColor;
in float a_backdropShadowBlur;
in float a_backdropPadding;
in vec4 a_backdropBorderColor;
in vec4 a_backdropExtra; // [borderWidth, cornerRadius, labelPadding, area]
in vec2 a_labelBoxOffset;
in vec2 a_quadCorner;

uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
uniform vec2 u_resolution;
uniform float u_pixelRatio;
uniform float u_labelMargin;
uniform float u_zoomLabelSizeRatio;
uniform float u_labelPixelSnapping;
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_nodeFrameTexture;
uniform int u_nodeFrameTextureWidth;
uniform sampler2D u_layerAttributeTexture;
uniform int u_layerAttributeTextureWidth;
uniform int u_layerAttributeTexelsPerNode;

out vec2 v_uv;
out vec2 v_nodeCenter;
out float v_nodeRadius;
out vec2 v_labelCenter;
out vec2 v_labelHalfSize;
out float v_aaWidth;
out float v_shapeId;
out float v_nodeRotation;
out float v_labelAngle;
out vec4 v_backdropColor;
out vec4 v_backdropShadowColor;
out float v_backdropShadowBlur;
out float v_backdropPadding;
out vec4 v_backdropBorderColor;
out float v_backdropBorderWidth;
out float v_backdropCornerRadius;
out float v_backdropArea;
`.concat(as(e,a,"out"),`

`).concat(mt,`
`).concat(Nt,`
`).concat(nn,`

void main() {
  int nodeIdx = int(a_nodeIndex);
`).concat(s.fetchCode,`
`).concat(s.varyingAssignments,`

  // Node data: (x, y, size, shapeId). shapeId (global) is forwarded to the
  // fragment shader, which keeps the shape SDF for the outline.
  vec4 nodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  vec2 nodePosition = nodeData.xy;
  float nodeSize = nodeData.z;
  float shapeId = nodeData.w;

  // Per-node rotation alignment (0 = viewport, 1 = graph). nodeRotation drives
  // the fragment's shape outline; labelRotation turns the label box with camera.
  vec4 nodeFlags = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  float nodeRotation = nodeFlags.r;
  float labelRotation = nodeFlags.g;
  v_nodeRotation = nodeRotation;

  `).concat(Jo,`
  // CSS pixel attributes are multiplied by u_pixelRatio to match nodeRadiusPixels,
  // which is already in physical pixels (nodeRadiusNDC * u_resolution.x / 2.0).
  float padding = a_backdropPadding * u_pixelRatio;
  float shadowBlur = a_backdropShadowBlur * u_pixelRatio;
  // Unpack a_backdropExtra: [borderWidth, cornerRadius, labelPadding, area]
  float borderWidth = a_backdropExtra.x * u_pixelRatio;
  float cornerRadius = a_backdropExtra.y * u_pixelRatio;
  float labelPad = a_backdropExtra.z * u_pixelRatio;
  float backdropArea = a_backdropExtra.w;
  // Use 2x shadowBlur so the Gaussian fully decays before the quad edge
  float totalExpansion = shadowBlur * 2.0 + borderWidth;
  float enlargedRadius = nodeRadiusPixels + padding;

  // Circumscribed radius for the quad bounds. Non-circular shapes reach past
  // their inradius out to their circumradius (= enlargedRadius / inradiusFactor),
  // in any direction once rotated. The axis-aligned quad must contain that, or
  // the fill/shadow gets clipped (square corners, triangle tip, etc.).
  `).concat(o,`
  float boundRadius = enlargedRadius / inradiusFactor;

  // Apply zoom-dependent label size scaling
  float zoomScale = u_zoomLabelSizeRatio;
  float labelW = a_labelWidth * zoomScale * u_pixelRatio;
  float labelH = a_labelHeight * zoomScale * u_pixelRatio;
  float labelMargin = u_labelMargin * zoomScale * u_pixelRatio;

  // Only apply labelPad when a label is actually present
  float effectiveLabelPad = labelW > 0.0 ? labelPad : 0.0;
  vec2 labelHalfSize = vec2(labelW * 0.5 + effectiveLabelPad, labelH * 0.5 + effectiveLabelPad);
  vec2 labelOffset = vec2(0.0);

  // Effective label angle: intrinsic angle plus the camera angle when the label
  // is graph-aligned, so the box orbits the node in lockstep with the frame-pass.
  float labelAngle = a_labelAngle - labelRotation * u_cameraAngle;
  float la_c = cos(labelAngle);
  float la_s = sin(labelAngle);
  mat2 labelRotMat = mat2(la_c, -la_s, la_s, la_c);

  vec3 nodeClip = u_matrix * vec3(nodePosition, 1.0);
  vec2 snapDelta = vec2(0.0);

  if (labelW > 0.0) {
    // labelW > 0.0 means this node's label is displayed, so the frame-pass wrote
    // its edge distance this frame.
    float edgeDistPixels = nodeRadiusPixels * readFrameTexel(u_nodeFrameTexture, u_nodeFrameTextureWidth, nodeIdx).r;
    // labelMargin matches the label shader's margin (gap from node edge to text)
    float labelStart = edgeDistPixels + labelMargin;
    // Above/below center on the actual glyph height, not the font line box, so
    // the box stays aligned with the rendered text (matches labelBoxCenter()).
    float textHalf = a_textHeight * zoomScale * u_pixelRatio * 0.5;

    // Snap node center to pixel grid so label/backdrop/attachment move as a unit
    vec2 nodeScreen = vec2(
      (nodeClip.x + 1.0) * u_resolution.x,
      (1.0 - nodeClip.y) * u_resolution.y
    ) * 0.5;
    snapDelta = (round(nodeScreen) - nodeScreen) * u_labelPixelSnapping;

    if (a_positionMode < 0.5) {
      // Right: box spans from node center to text end + padding
      float boxRightEdge = labelStart + labelW + labelPad;
      labelOffset = vec2(boxRightEdge * 0.5, 0.0);
      labelHalfSize.x = boxRightEdge * 0.5;
    } else if (a_positionMode < 1.5) {
      // Left: mirror of right
      float boxLeftEdge = labelStart + labelW + labelPad;
      labelOffset = vec2(-boxLeftEdge * 0.5, 0.0);
      labelHalfSize.x = boxLeftEdge * 0.5;
    } else if (a_positionMode < 2.5) {
      // Above: text bottom at labelStart, centered horizontally
      labelOffset = vec2(0.0, -(labelStart + textHalf));
    } else if (a_positionMode < 3.5) {
      // Below: text top at labelStart, centered horizontally
      labelOffset = vec2(0.0, labelStart + textHalf);
    }
    // over (>=4): labelOffset stays (0,0) — text centered on the node.

    // The attachment-cover shift is in label space (like the attachment itself),
    // so rotate it together with the position offset — otherwise the box drifts
    // off the attachment as the label angle grows.
    labelOffset = labelRotMat * (labelOffset + a_labelBoxOffset * zoomScale * u_pixelRatio);
  }

  // For node-only mode, zero out label dimensions
  if (backdropArea > 0.5 && backdropArea < 1.5) {
    labelHalfSize = vec2(0.0);
    labelOffset = vec2(0.0);
  }

  vec2 minBound, maxBound;

  bool hasLabelBounds = labelW > 0.0 && (backdropArea > 1.5 || backdropArea < 0.5);

  if (hasLabelBounds) {
    // Union with label bounds (area=both) or label-only bounds (area=label)
    vec2 labelMin, labelMax;

    if (a_labelAngle != 0.0) {
      vec2 corner1 = labelOffset + labelRotMat * vec2(-labelHalfSize.x, -labelHalfSize.y);
      vec2 corner2 = labelOffset + labelRotMat * vec2(labelHalfSize.x, -labelHalfSize.y);
      vec2 corner3 = labelOffset + labelRotMat * vec2(labelHalfSize.x, labelHalfSize.y);
      vec2 corner4 = labelOffset + labelRotMat * vec2(-labelHalfSize.x, labelHalfSize.y);
      labelMin = min(min(corner1, corner2), min(corner3, corner4));
      labelMax = max(max(corner1, corner2), max(corner3, corner4));
    } else {
      labelMin = labelOffset - labelHalfSize;
      labelMax = labelOffset + labelHalfSize;
    }

    if (backdropArea > 1.5) {
      // Label-only: bounds from label rect only
      minBound = labelMin - totalExpansion;
      maxBound = labelMax + totalExpansion;
    } else {
      // Both: union of node + label
      minBound = min(-vec2(boundRadius), labelMin) - totalExpansion;
      maxBound = max(vec2(boundRadius), labelMax) + totalExpansion;
    }
  } else {
    // Node-only or no visible label
    float totalRadius = boundRadius + totalExpansion;
    minBound = -vec2(totalRadius);
    maxBound = vec2(totalRadius);
  }

  vec2 quadSize = maxBound - minBound;
  vec2 quadCenter = (minBound + maxBound) * 0.5;

  vec2 localPos = quadCenter + a_quadCorner * quadSize * 0.5 + snapDelta;
  vec2 ndcOffset = localPos * 2.0 / u_resolution;
  ndcOffset.y = -ndcOffset.y;

  gl_Position = vec4(nodeClip.xy + ndcOffset, 0.0, 1.0);

  v_uv = localPos;
  v_nodeCenter = vec2(0.0);
  v_nodeRadius = nodeRadiusPixels;
  v_labelCenter = labelOffset;
  v_labelHalfSize = labelHalfSize;
  v_aaWidth = 1.0;
  v_shapeId = shapeId;
  v_labelAngle = labelAngle;
  v_backdropColor = a_backdropColor;
  v_backdropShadowColor = a_backdropShadowColor;
  v_backdropShadowBlur = a_backdropShadowBlur;
  v_backdropPadding = a_backdropPadding;
  v_backdropBorderColor = a_backdropBorderColor;
  v_backdropBorderWidth = borderWidth;
  v_backdropCornerRadius = cornerRadius;
  v_backdropArea = backdropArea;
}
`);return l}function Od(r){var n=r.shapes,t=r.layers,e=r.shapeGlobalIds,a=Sa(n),i=An(n).map(function(h){return"uniform ".concat(h.type," ").concat(h.name,";")}).join(`
`),s=function(g){return or(g,"nodeUV","1.0")},o;if(n.length===1)o="float nodeSdfNormalized = ".concat(s(n[0]),";");else{var l=n.map(function(h,g){var p=e?e[g]:g;return"    case ".concat(p,": nodeSdfNormalized = ").concat(s(h),"; break;")}).join(`
`),u=s(n[0]);o=`float nodeSdfNormalized;
  int shapeId = int(v_shapeId);
  switch (shapeId) {
`.concat(l,`
    default: nodeSdfNormalized = `).concat(u,`;
  }`)}var d=`float effectiveRadius = max(enlargedRadius - cornerRadius, 0.01);
  float ca = u_cameraAngle * v_nodeRotation;
  float ca_c = cos(ca);
  float ca_s = sin(ca);
  vec2 rotatedScreenUV = mat2(ca_c, -ca_s, ca_s, ca_c) * screenUV;
  vec2 nodeUV = vec2(rotatedScreenUV.x, -rotatedScreenUV.y) / effectiveRadius;`,c=`#version 300 es
precision highp float;

in vec2 v_uv;
in vec2 v_nodeCenter;
in float v_nodeRadius;
in vec2 v_labelCenter;
in vec2 v_labelHalfSize;
in float v_aaWidth;
in float v_shapeId;
in float v_nodeRotation;
in float v_labelAngle;
in vec4 v_backdropColor;
in vec4 v_backdropShadowColor;
in float v_backdropShadowBlur;
in float v_backdropPadding;
in vec4 v_backdropBorderColor;
in float v_backdropBorderWidth;
in float v_backdropCornerRadius;
in float v_backdropArea;
`.concat(as(n,t,"in"),`

uniform float u_cameraAngle;
`).concat(i,`

layout(location = 0) out vec4 fragColor;
layout(location = 1) out vec4 fragPicking;

`).concat(a,`
`).concat(Td,`
`).concat(Sd,`
`).concat(Ed,`
`).concat(wd,`

void main() {
  vec4 backdropColor = v_backdropColor;
  vec4 shadowColor = v_backdropShadowColor;
  float shadowBlur = v_backdropShadowBlur;
  float padding = v_backdropPadding;
  vec4 borderColor = v_backdropBorderColor;
  float borderWidth = v_backdropBorderWidth;
  float cornerRadius = v_backdropCornerRadius;

  float enlargedRadius = v_nodeRadius + padding;
  vec2 screenUV = v_uv - v_nodeCenter;
  `).concat(d,`

  // Query the correct shape SDF based on shapeId
  `).concat(o,`
  float nodeSdfPixels = nodeSdfNormalized * effectiveRadius - cornerRadius;

  // Label SDF with optional corner radius and rotation
  float labelSdfPixels;
  if (v_labelHalfSize.x > 0.0) {
    vec2 labelP = v_uv - v_labelCenter;
    labelSdfPixels = sdfRoundedRotatedBox(labelP, v_labelHalfSize, v_labelAngle, cornerRadius);
  } else {
    labelSdfPixels = 10000.0;
  }

  // Select area: 0=both, 1=node, 2=label
  float combinedSdf;
  if (v_backdropArea > 1.5) {
    combinedSdf = labelSdfPixels;
  } else if (v_backdropArea > 0.5) {
    combinedSdf = nodeSdfPixels;
  } else {
    combinedSdf = min(nodeSdfPixels, labelSdfPixels);
  }

  // Fill + border composite
  float outerEdge = smoothstep(v_aaWidth, -v_aaWidth, combinedSdf);
  vec4 background;
  if (borderWidth > 0.5) {
    float innerEdge = smoothstep(v_aaWidth, -v_aaWidth, combinedSdf + borderWidth);
    float fillAlpha = innerEdge * backdropColor.a;
    vec4 fill = vec4(backdropColor.rgb * fillAlpha, fillAlpha);
    float borderAlpha = (outerEdge - innerEdge) * borderColor.a;
    vec4 border = vec4(borderColor.rgb * borderAlpha, borderAlpha);
    background = fill + border * (1.0 - fill.a);
  } else {
    float fillAlpha = outerEdge * backdropColor.a;
    background = vec4(backdropColor.rgb * fillAlpha, fillAlpha);
  }

  // Gaussian-like shadow falloff (mimics canvas shadowBlur)
  vec4 shadow = vec4(0.0);
  float sigma = shadowBlur / 2.5;
  if (sigma > 0.001) {
    float shadowDist = max(0.0, combinedSdf);
    float shadowAlpha = exp(-(shadowDist * shadowDist) / (2.0 * sigma * sigma)) * shadowColor.a;
    shadow = vec4(shadowColor.rgb * shadowAlpha, shadowAlpha);
  }

  fragColor = background + shadow * (1.0 - background.a);
  fragPicking = vec4(0.0);
}
`);return c}function Ud(r){var n=["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_labelPixelSnapping","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode"],t=V(An(r)),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.includes(a.name)||n.push(a.name)}}catch(i){t.e(i)}finally{t.f()}return n}function jd(r){return{vertexShader:Bd(r),fragmentShader:Od(r),uniforms:Ud(r.shapes)}}function Hd(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=e.shapes,u=e.layers,d=e.getAttributeTexture,c=e.shapeGlobalIds;if(l.length===0)throw new Error("createBackdropProgram: at least one shape must be provided in 'shapes'");var h=(a=o.margin)!==null&&a!==void 0?a:5,g=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},p={shapes:l,layers:u,shapeGlobalIds:c},b=jd(p),m=(function(f){function y(){var x;ye(this,y);for(var v=arguments.length,_=new Array(v),T=0;T<v;T++)_[T]=arguments[T];return x=Ne(this,y,[].concat(_)),I(x,"totalBackdropCount",0),I(x,"bufferCapacity",0),x}return Ge(y,f),xe(y,[{key:"getDefinition",value:function(){var v=WebGL2RenderingContext,_=v.FLOAT,T=v.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:b.vertexShader,FRAGMENT_SHADER_SOURCE:b.fragmentShader,METHOD:T,UNIFORMS:b.uniforms,ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:_},{name:"a_labelWidth",size:1,type:_},{name:"a_labelHeight",size:1,type:_},{name:"a_textHeight",size:1,type:_},{name:"a_positionMode",size:1,type:_},{name:"a_labelAngle",size:1,type:_},{name:"a_backdropColor",size:4,type:_},{name:"a_backdropShadowColor",size:4,type:_},{name:"a_backdropShadowBlur",size:1,type:_},{name:"a_backdropPadding",size:1,type:_},{name:"a_backdropBorderColor",size:4,type:_},{name:"a_backdropExtra",size:4,type:_},{name:"a_labelBoxOffset",size:2,type:_}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:_}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processBackdrop",value:function(v,_){var T=this.floats,w=this.STRIDE,E=v*w;T[E++]=_.nodeIndex,T[E++]=_.labelWidth,T[E++]=_.labelHeight,T[E++]=_.textHeight,T[E++]=bn[_.position],T[E++]=_.labelAngle,T[E++]=_.backdropColor[0],T[E++]=_.backdropColor[1],T[E++]=_.backdropColor[2],T[E++]=_.backdropColor[3],T[E++]=_.backdropShadowColor[0],T[E++]=_.backdropShadowColor[1],T[E++]=_.backdropShadowColor[2],T[E++]=_.backdropShadowColor[3],T[E++]=_.backdropShadowBlur,T[E++]=_.backdropPadding,T[E++]=_.backdropBorderColor[0],T[E++]=_.backdropBorderColor[1],T[E++]=_.backdropBorderColor[2],T[E++]=_.backdropBorderColor[3],T[E++]=_.backdropBorderWidth,T[E++]=_.backdropCornerRadius,T[E++]=_.backdropLabelPadding,T[E++]=_.backdropArea,T[E++]=_.labelBoxOffset[0],T[E++]=_.labelBoxOffset[1]}},{key:"setUniforms",value:function(v,_){var T=_.gl,w=_.uniformLocations;T.uniformMatrix3fv(w.u_matrix,!1,v.matrix),T.uniform1f(w.u_sizeRatio,v.sizeRatio),T.uniform1f(w.u_correctionRatio,v.correctionRatio),T.uniform1f(w.u_cameraAngle,v.cameraAngle),T.uniform2f(w.u_resolution,v.width*v.pixelRatio,v.height*v.pixelRatio),T.uniform1f(w.u_pixelRatio,v.pixelRatio),T.uniform1f(w.u_labelMargin,y.labelMargin),T.uniform1f(w.u_zoomLabelSizeRatio,1/g(v.zoomRatio)),T.uniform1f(w.u_labelPixelSnapping,v.labelPixelSnapping),T.uniform1i(w.u_nodeDataTexture,v.nodeDataTextureUnit),T.uniform1i(w.u_nodeDataTextureWidth,v.nodeDataTextureWidth),T.uniform1i(w.u_nodeFrameTexture,v.nodeFrameTextureUnit),T.uniform1i(w.u_nodeFrameTextureWidth,v.nodeFrameTextureWidth);var E=d();w.u_layerAttributeTexture&&E&&(E.bind(_t),T.uniform1i(w.u_layerAttributeTexture,_t),T.uniform1i(w.u_layerAttributeTextureWidth,E.getTextureWidth()),T.uniform1i(w.u_layerAttributeTexelsPerNode,E.getTexelsPerItem()));var C=V(An(l)),R;try{for(C.s();!(R=C.n()).done;){var G=R.value;this.setTypedUniform(G,_)}}catch(D){C.e(D)}finally{C.f()}}},{key:"hasNothingToRender",value:function(){return this.totalBackdropCount===0}},{key:"drawWebGL",value:function(v,_){var T=_.gl;this.totalBackdropCount!==0&&(this.isInstanced?T.drawArraysInstanced(v,0,this.VERTICES,this.totalBackdropCount):T.drawArrays(v,0,this.totalBackdropCount*this.VERTICES))}},{key:"reallocate",value:function(v){this.totalBackdropCount=v,v>this.bufferCapacity&&(this.bufferCapacity=Math.max(v,Math.ceil(this.bufferCapacity*1.5)||10),Fe(y,"reallocate",this)([this.bufferCapacity]))}}])})(St);return I(m,"labelMargin",h),new m(r,n,t)}var is=(function(r){function n(){var t;ye(this,n);for(var e=arguments.length,a=new Array(e),i=0;i<e;i++)a[i]=arguments[i];return t=Ne(this,n,[].concat(a)),I(t,"totalCharacterCount",0),I(t,"bufferCapacity",0),t}return Ge(n,r),xe(n,[{key:"processLabel",value:function(e,a,i){if(i.hidden||!i.text)return 0;for(var s=i.text,o=s.length,l=0;l<o;l++){var u=s[l];this.processCharacter(a+l,i,u,l)}return o}},{key:"hasNothingToRender",value:function(){return this.totalCharacterCount===0}},{key:"drawWebGL",value:function(e,a){var i=a.gl;this.totalCharacterCount!==0&&(this.isInstanced?i.drawArraysInstanced(e,0,this.VERTICES,this.totalCharacterCount):i.drawArrays(e,0,this.totalCharacterCount*this.VERTICES))}},{key:"reallocate",value:function(e){this.totalCharacterCount=e,e>this.bufferCapacity&&(this.bufferCapacity=Math.max(e,Math.ceil(this.bufferCapacity*1.5)||1e3),Fe(n,"reallocate",this)([this.bufferCapacity]))}}])})(St);function $d(){var r=`#version 300 es

in float a_nodeIndex;
in vec4 a_id;
in vec4 a_color;
in float a_labelWidth;
in float a_labelHeight;
in float a_textHeight;
in float a_positionMode;
in float a_labelAngle;
in float a_padding;
in vec2 a_quadCorner;

uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
uniform vec2 u_resolution;
uniform float u_pixelRatio;
uniform float u_labelMargin;
uniform float u_zoomLabelSizeRatio;
uniform float u_labelPixelSnapping;
uniform float u_pickingPadding;
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_nodeFrameTexture;
uniform int u_nodeFrameTextureWidth;

out vec4 v_id;
out vec4 v_color;

`.concat(mt,`
`).concat(Nt,`
`).concat(nn,`
`).concat(ns,`

void main() {
  int nodeIdx = int(a_nodeIndex);

  // Node data: (x, y, size, shapeId).
  vec4 nodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  vec2 nodePosition = nodeData.xy;
  float nodeSize = nodeData.z;

  // Shape-aware edge distance, read once from the shared frame texture.
  float edgeDist = readFrameTexel(u_nodeFrameTexture, u_nodeFrameTextureWidth, nodeIdx).r;

  // Per-node label rotation alignment: 0 = viewport, 1 = label turns with camera.
  float labelRotation = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx).g;

  `).concat(Jo,`

  float zoomScale = u_zoomLabelSizeRatio;
  float labelW = a_labelWidth * zoomScale * u_pixelRatio;
  float labelH = a_labelHeight * zoomScale * u_pixelRatio;
  float labelMargin = u_labelMargin * zoomScale * u_pixelRatio;
#ifdef PICKING_MODE
  float padding = u_pickingPadding * u_pixelRatio;
#else
  float padding = a_padding * u_pixelRatio;
#endif

  if (labelW <= 0.0) {
    gl_Position = vec4(2.0, 0.0, 0.0, 1.0);
    v_id = vec4(0.0);
    v_color = vec4(0.0);
    return;
  }

  vec2 labelHalfSize = vec2(labelW * 0.5 + padding, labelH * 0.5 + padding);
  vec2 labelOffset = vec2(0.0);

  // Graph-aligned labels add the camera angle so the rect orbits with the text.
  float labelAngle = a_labelAngle - labelRotation * u_cameraAngle;
  float la_c = cos(labelAngle);
  float la_s = sin(labelAngle);
  mat2 labelRotMat = mat2(la_c, -la_s, la_s, la_c);

  vec3 nodeClip = u_matrix * vec3(nodePosition, 1.0);
  vec2 nodeScreen = vec2(
    (nodeClip.x + 1.0) * u_resolution.x,
    (1.0 - nodeClip.y) * u_resolution.y
  ) * 0.5;
  vec2 snapDelta = (round(nodeScreen) - nodeScreen) * u_labelPixelSnapping;

  if (a_positionMode < 4.0) {
    float labelStart = nodeRadiusPixels * edgeDist + labelMargin;
    float textHalf = a_textHeight * zoomScale * u_pixelRatio * 0.5;
    // Box center uses the text half-size; the padding expands the quad below.
    labelOffset = labelRotMat * labelBoxCenter(a_positionMode, labelStart, vec2(labelW * 0.5, labelH * 0.5), textHalf);
  }

  // Rotate the rect with the label so it stays aligned with the (rotated) text.
  vec2 localPos = labelOffset + labelRotMat * (a_quadCorner * labelHalfSize);
  vec2 ndcOffset = (localPos + snapDelta) * 2.0 / u_resolution;
  ndcOffset.y = -ndcOffset.y;

  gl_Position = vec4(nodeClip.xy + ndcOffset, 0.0, 1.0);
  v_id = a_id;
  v_color = a_color;
}
`);return r}var Vd=`#version 300 es
precision highp float;

in vec4 v_id;
in vec4 v_color;

out vec4 fragColor;

void main() {
  #ifdef PICKING_MODE
    fragColor = v_id;
  #else
    if (v_color.a <= 0.0) discard;
    // v_color is non-premultiplied RGBA (0-1); convert to premultiplied for blending
    fragColor = vec4(v_color.rgb * v_color.a, v_color.a);
  #endif
}
`;function qd(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:wn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=$d(),c=(function(h){function g(){var p;ye(this,g);for(var b=arguments.length,m=new Array(b),f=0;f<b;f++)m[f]=arguments[f];return p=Ne(this,g,[].concat(m)),I(p,"totalCount",0),I(p,"bufferCapacity",0),p}return Ge(g,h),xe(g,[{key:"getDefinition",value:function(){var b=WebGL2RenderingContext,m=b.FLOAT,f=b.UNSIGNED_BYTE,y=b.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:Vd,METHOD:y,UNIFORMS:["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_labelPixelSnapping","u_pickingPadding","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth"],ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:m},{name:"a_id",size:4,type:f,normalized:!0},{name:"a_color",size:4,type:f,normalized:!0},{name:"a_labelWidth",size:1,type:m},{name:"a_labelHeight",size:1,type:m},{name:"a_textHeight",size:1,type:m},{name:"a_positionMode",size:1,type:m},{name:"a_labelAngle",size:1,type:m},{name:"a_padding",size:1,type:m}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:m}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processLabelBackground",value:function(b,m){var f=this.floats,y=this.ints,x=b*this.STRIDE;f[x++]=m.nodeIndex,y[x++]=m.id,f[x++]=m.color,f[x++]=m.labelWidth,f[x++]=m.labelHeight,f[x++]=m.textHeight,f[x++]=m.positionMode,f[x++]=m.labelAngle,f[x++]=m.padding}},{key:"setUniforms",value:function(b,m){var f=m.gl,y=m.uniformLocations;f.uniformMatrix3fv(y.u_matrix,!1,b.matrix),f.uniform1f(y.u_sizeRatio,b.sizeRatio),f.uniform1f(y.u_correctionRatio,b.correctionRatio),f.uniform1f(y.u_cameraAngle,b.cameraAngle),f.uniform2f(y.u_resolution,b.width*b.pixelRatio,b.height*b.pixelRatio),f.uniform1f(y.u_pixelRatio,b.pixelRatio),f.uniform1f(y.u_labelMargin,g.labelMargin),f.uniform1f(y.u_zoomLabelSizeRatio,1/u(b.zoomRatio)),f.uniform1f(y.u_labelPixelSnapping,b.labelPixelSnapping),f.uniform1f(y.u_pickingPadding,b.labelPickingPadding),f.uniform1i(y.u_nodeDataTexture,b.nodeDataTextureUnit),f.uniform1i(y.u_nodeDataTextureWidth,b.nodeDataTextureWidth),f.uniform1i(y.u_nodeFrameTexture,b.nodeFrameTextureUnit),f.uniform1i(y.u_nodeFrameTextureWidth,b.nodeFrameTextureWidth)}},{key:"hasNothingToRender",value:function(){return this.totalCount===0}},{key:"drawWebGL",value:function(b,m){var f=m.gl;this.totalCount!==0&&f.drawArraysInstanced(f.TRIANGLE_STRIP,0,this.VERTICES,this.totalCount)}},{key:"reallocate",value:function(b){this.totalCount=b,b>this.bufferCapacity&&(this.bufferCapacity=Math.max(b,Math.ceil(this.bufferCapacity*1.5)||10),Fe(g,"reallocate",this)([this.bufferCapacity]))}}])})(St);return I(c,"labelMargin",l),new c(r,n,t)}var ct={fontSize:64,buffer:8,radius:24,cutoff:.25,maxTextureSize:2048,debounceTimeout:100},hn=2,yn=1e20;function Xd(r,n,t,e,a){var i=r+a*4,s=document.createElement("canvas");s.width=i,s.height=i;var o=s.getContext("2d",{willReadFrequently:!0});return o.font="".concat(e," ").concat(t," ").concat(r,"px ").concat(n),o.textBaseline="alphabetic",o.textAlign="left",o.fillStyle="black",{ctx:o,canvasSize:i,gridOuter:new Float64Array(i*i),gridInner:new Float64Array(i*i),f:new Float64Array(i),z:new Float64Array(i+1),v:new Uint16Array(i)}}function Yd(r,n,t,e,a){var i=r.ctx,s=r.canvasSize,o=i.measureText(n),l=o.width,u=o.actualBoundingBoxAscent,d=o.actualBoundingBoxDescent,c=o.actualBoundingBoxLeft,h=o.actualBoundingBoxRight,g=Math.ceil(u),p=Math.ceil(c),b=Math.max(0,Math.min(s-t,Math.ceil(c)+Math.ceil(h))),m=Math.min(s-t,g+Math.ceil(d)),f=b+2*t,y=m+2*t,x=Math.max(f*y,0),v=new Uint8ClampedArray(x),_={data:v,width:f,height:y,glyphWidth:b,glyphHeight:m,glyphTop:g,glyphLeft:p,glyphAdvance:l};if(b===0||m===0)return _;var T=r.gridInner,w=r.gridOuter;i.clearRect(t,t,b,m),i.fillText(n,t+p,t+g);var E=i.getImageData(t,t,b,m);w.fill(yn,0,x),T.fill(0,0,x);for(var C=0;C<m;C++)for(var R=0;R<b;R++){var G=E.data[4*(C*b+R)+3]/255;if(G!==0){var D=(C+t)*f+R+t;if(G===1)w[D]=0,T[D]=yn;else{var S=.5-G;w[D]=S>0?S*S:0,T[D]=S<0?S*S:0}}}pi(w,0,0,f,y,f,r.f,r.v,r.z),pi(T,t,t,b,m,f,r.f,r.v,r.z);for(var N=0;N<x;N++){var z=Math.sqrt(w[N])-Math.sqrt(T[N]);v[N]=Math.round(255-255*(z/e+a))}return _}function pi(r,n,t,e,a,i,s,o,l){for(var u=n;u<n+e;u++)vi(r,t*i+u,i,a,s,o,l);for(var d=t;d<t+a;d++)vi(r,d*i+n,1,e,s,o,l)}function vi(r,n,t,e,a,i,s){i[0]=0,s[0]=-yn,s[1]=yn,a[0]=r[n];for(var o=1,l=0,u=0;o<e;o++){a[o]=r[n+o*t];var d=o*o;do{var c=i[l];u=(a[o]-a[c]+d-c*c)/(o-c)/2}while(u<=s[l]&&--l>-1);l++,i[l]=o,s[l]=u,s[l+1]=yn}for(var h=0,g=0;h<e;h++){for(;s[g+1]<h;)g++;var p=i[g],b=h-p;r[n+h*t]=a[p]+b*b}}var Kt=(function(r){function n(){var t,e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};return ye(this,n),t=Ne(this,n),I(t,"fonts",new Map),I(t,"textures",[]),I(t,"cursor",{x:0,y:0,rowHeight:0,atlasIndex:0}),I(t,"pendingGlyphs",[]),I(t,"debounceTimer",null),t.options=Y(Y({},ct),e),t.canvas=document.createElement("canvas"),t.canvas.width=t.options.maxTextureSize,t.canvas.height=t.options.maxTextureSize,t.ctx=t.canvas.getContext("2d",{willReadFrequently:!0}),t.measureCanvas=document.createElement("canvas"),t.measureCtx=t.measureCanvas.getContext("2d"),t.textures.push(t.ctx.getImageData(0,0,1,1)),t}return Ge(n,r),xe(n,[{key:"getFontKey",value:function(e){return"".concat(e.family,"-").concat(e.weight,"-").concat(e.style)}},{key:"registerFont",value:function(e){var a=this.getFontKey(e);if(this.fonts.has(a))return a;var i=Xd(this.options.fontSize,e.family,e.weight,e.style,this.options.buffer);return this.fonts.set(a,{descriptor:e,generator:i,glyphs:new Map}),a}},{key:"ensureGlyphs",value:function(e,a){var i=this.fonts.get(a);if(!i)throw new Error('Font "'.concat(a,'" is not registered. Call registerFont() first.'));var s=!1,o=V(e),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.codePointAt(0);d!==void 0&&(i.glyphs.has(d)||(this.pendingGlyphs.push({fontKey:a,charCode:d}),s=!0))}}catch(c){o.e(c)}finally{o.f()}s&&this.scheduleTextureGeneration()}},{key:"measureText",value:function(e,a){var i=this.fonts.get(a);if(!i)throw new Error('Font "'.concat(a,'" is not registered.'));var s=i.descriptor,o=s.family,l=s.weight,u=s.style;return this.measureCtx.font="".concat(u," ").concat(l," ").concat(this.options.fontSize,"px ").concat(o),this.measureCtx.measureText(e).width}},{key:"getGlyph",value:function(e,a){var i=this.fonts.get(a);if(i)return i.glyphs.get(e)}},{key:"getTextures",value:function(){return this.textures}},{key:"getFontCount",value:function(){return this.fonts.size}},{key:"getGlyphCount",value:function(){var e=0,a=V(this.fonts.values()),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;e+=s.glyphs.size}}catch(o){a.e(o)}finally{a.f()}return e}},{key:"hasPendingGlyphs",value:function(){return this.pendingGlyphs.length>0}},{key:"flush",value:function(){this.debounceTimer&&(clearTimeout(this.debounceTimer),this.debounceTimer=null),this.generateTextures()}},{key:"destroy",value:function(){this.debounceTimer&&clearTimeout(this.debounceTimer),this.fonts.clear(),this.textures=[],this.pendingGlyphs=[],this.removeAllListeners()}},{key:"scheduleTextureGeneration",value:function(){var e=this;this.debounceTimer===null&&(this.options.debounceTimeout===null?this.generateTextures():this.debounceTimer=setTimeout(function(){e.debounceTimer=null,e.generateTextures()},this.options.debounceTimeout))}},{key:"generateTextures",value:function(){if(this.pendingGlyphs.length!==0){var e=this.options,a=e.maxTextureSize,i=e.buffer,s=e.radius,o=e.cutoff,l=V(this.pendingGlyphs),u;try{for(l.s();!(u=l.n()).done;){var d=u.value,c=d.fontKey,h=d.charCode,g=this.fonts.get(c);if(!(!g||g.glyphs.has(h))){var p=String.fromCodePoint(h),b=Yd(g.generator,p,i,s,o),m=b.width,f=b.height;this.cursor.x+m+hn>a&&(this.cursor.x=0,this.cursor.y+=this.cursor.rowHeight+hn,this.cursor.rowHeight=0),this.cursor.y+f+hn>a&&(this.finalizeCurrentTexture(),this.cursor={x:0,y:0,rowHeight:0,atlasIndex:this.cursor.atlasIndex+1},this.ctx.clearRect(0,0,a,a));for(var y=b.data,x=new Uint8ClampedArray(m*f*4),v=0;v<y.length;v++){var _=v*4;x[_]=255,x[_+1]=255,x[_+2]=255,x[_+3]=y[v]}var T=new ImageData(x,m,f);this.ctx.putImageData(T,this.cursor.x,this.cursor.y);var w={charCode:h,width:b.glyphWidth,height:b.glyphHeight,bearingX:-b.glyphLeft-i,bearingY:b.glyphTop+i,advance:b.glyphAdvance,atlasX:this.cursor.x,atlasY:this.cursor.y,atlasWidth:m,atlasHeight:f,atlasIndex:this.cursor.atlasIndex};g.glyphs.set(h,w),this.cursor.x+=m+hn,this.cursor.rowHeight=Math.max(this.cursor.rowHeight,f)}}}catch(E){l.e(E)}finally{l.f()}this.finalizeCurrentTexture(),this.pendingGlyphs=[],this.emit(n.ATLAS_UPDATED_EVENT,{textures:this.textures,glyphCount:this.getGlyphCount()})}}},{key:"finalizeCurrentTexture",value:function(){var e=this.options.maxTextureSize,a=this.cursor.y>0||this.cursor.rowHeight>0,i=Math.min(e,Math.max(this.cursor.x,a?e:1)),s=Math.min(e,this.cursor.y+this.cursor.rowHeight+hn),o=this.ctx.getImageData(0,0,i,s);this.cursor.atlasIndex>=this.textures.length?this.textures.push(o):this.textures[this.cursor.atlasIndex]=o}}])})(ua.EventEmitter);I(Kt,"ATLAS_UPDATED_EVENT","atlasUpdated");var Kd=ct.fontSize;function Zd(){var r=`  // -------------------------------------------------------------------------
  // Step 3: Calculate position offset from the shared edge distance
  // -------------------------------------------------------------------------
  vec2 positionOffset = vec2(0.0);

  if (a_positionMode < 4.0) {
    vec2 screenDir = getLabelDirection(a_positionMode);
    float boundaryDistPixels = nodeRadiusPixels * edgeDist;
    positionOffset = screenDir * (boundaryDistPixels + margin);
  }`,n=`#version 300 es

// ============================================================================
// Attributes
// ============================================================================

// Per-character (instanced)
in float a_nodeIndex;        // Index into node data texture
in vec2 a_charOffset;        // Character offset from label origin (pixels)
in vec2 a_charSize;          // Character dimensions (pixels)
in vec4 a_texCoords;         // Atlas coords: (x, y, width, height) in pixels
in vec4 a_color;             // Text color (RGBA)
in float a_margin;           // Gap between node edge and label (pixels)
in float a_positionMode;     // Position: 0=right, 1=left, 2=above, 3=below, 4=over
in float a_labelWidth;       // Total label width (pixels)
in float a_labelHeight;      // Label height (pixels)
in float a_verticalCenter;   // Vertical center offset from baseline (pixels)
in float a_textHeight;       // Actual text height: maxAscent + maxDescent (pixels)
in float a_labelAngle;       // Label rotation angle (radians)

// Per-vertex (constant quad corners)
in vec2 a_quadCorner;        // Quad corner: [-1,-1], [1,-1], [-1,1], [1,1]

// ============================================================================
// Uniforms
// ============================================================================

uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
uniform vec2 u_resolution;
uniform vec2 u_atlasSize;
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_nodeFrameTexture;
uniform int u_nodeFrameTextureWidth;
uniform float u_zoomLabelSizeRatio;
uniform float u_labelPixelSnapping;
uniform float u_pixelRatio;

// ============================================================================
// Varyings
// ============================================================================

out vec2 v_texCoord;
out vec4 v_color;
out float v_fontScale;

// ============================================================================
// Constants
// ============================================================================

const float bias = 255.0 / 254.0;
const float ATLAS_FONT_SIZE = `.concat(Le(Kd),`;

// ============================================================================
// Helper Functions
// ============================================================================

`).concat(mt,`
`).concat(Nt,`
`).concat(nn,`
`).concat(ts,`

// ============================================================================
// Main
// ============================================================================

void main() {
  // -------------------------------------------------------------------------
  // Step 0: Fetch node data + shared edge distance from textures
  // -------------------------------------------------------------------------
  // Node-data texture format: vec4(x, y, size, shapeId)
  // 2D texture layout: texCoord = (index % width, index / width)
  int nodeIdx = int(a_nodeIndex);
  vec4 nodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  vec2 a_anchorPosition = nodeData.xy;
  float a_nodeSize = nodeData.z;

  // Normalized edge distance from the shared frame texture (the frame-pass ran
  // the SDF search once; the label just reads the result).
  float edgeDist = readFrameTexel(u_nodeFrameTexture, u_nodeFrameTextureWidth, nodeIdx).r;

  // Per-node label rotation alignment: 0 = viewport, 1 = label turns with camera.
  float labelRotation = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx).g;

  // Apply zoom-dependent label size scaling
  // Positional values are in CSS pixels; multiply by u_pixelRatio to convert to
  // physical pixels, which is what the NDC conversion (/ u_resolution) expects.
  float zoomScale = u_zoomLabelSizeRatio;
  float margin = a_margin * zoomScale * u_pixelRatio;
  vec2 charOffset = a_charOffset * zoomScale * u_pixelRatio;
  vec2 charSize = a_charSize * zoomScale * u_pixelRatio;
  float labelWidth = a_labelWidth * zoomScale * u_pixelRatio;
  float labelHeight = a_labelHeight * zoomScale;

  // Font scale: ratio of CSS label size to the base atlas font size.
  // Divided by u_pixelRatio because the atlas is generated at ATLAS_FONT_SIZE * pixelRatio,
  // which cancels out the u_pixelRatio in the fragment shader's gamma formula and keeps
  // the anti-aliasing band width consistent across pixel densities.
  v_fontScale = a_labelHeight * zoomScale / (ATLAS_FONT_SIZE * u_pixelRatio);

  // -------------------------------------------------------------------------
  // Step 1: Transform node position to clip space
  // -------------------------------------------------------------------------
  vec3 anchorClip = u_matrix * vec3(a_anchorPosition, 1.0);

  // -------------------------------------------------------------------------
  // Step 2: Convert node size to screen pixels
  // -------------------------------------------------------------------------
  float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
  float nodeRadiusGraphSpace = a_nodeSize * u_correctionRatio / u_sizeRatio * 2.0;
  float nodeRadiusNDC = nodeRadiusGraphSpace * matrixScaleX;
  float nodeRadiusPixels = nodeRadiusNDC * u_resolution.x / 2.0;

`).concat(r,`

  // -------------------------------------------------------------------------
  // Step 4: Calculate final vertex position
  // -------------------------------------------------------------------------
  vec2 cornerOffset = (a_quadCorner + 1.0) * 0.5;
  vec2 charPixelPos = positionOffset + charOffset + cornerOffset * charSize;

  // Apply text alignment based on position mode
  float verticalCenter = a_verticalCenter * zoomScale * u_pixelRatio;
  float textHeight = a_textHeight * zoomScale * u_pixelRatio;
  float baselineToDescent = textHeight / 2.0 - verticalCenter;
  float baselineToAscent = textHeight / 2.0 + verticalCenter;

  if (a_positionMode < 0.5) {
    // Right: vertically center
    charPixelPos.y += verticalCenter;
  } else if (a_positionMode < 1.5) {
    // Left: right-align and vertically center
    charPixelPos.x -= labelWidth;
    charPixelPos.y += verticalCenter;
  } else if (a_positionMode < 2.5) {
    // Above: center horizontally, bottom of text at anchor
    charPixelPos.x -= labelWidth * 0.5;
    charPixelPos.y -= baselineToDescent;
  } else if (a_positionMode < 3.5) {
    // Below: center horizontally, top of text at anchor
    charPixelPos.x -= labelWidth * 0.5;
    charPixelPos.y += baselineToAscent;
  } else {
    // Over: center both
    charPixelPos.x -= labelWidth * 0.5;
    charPixelPos.y += verticalCenter;
  }

  // Apply label angle rotation. Graph-aligned labels add the camera angle so the
  // whole label orbits the node in lockstep with the frame-pass edge distance.
  float labelAngle = a_labelAngle - labelRotation * u_cameraAngle;
  float la_c = cos(labelAngle);
  float la_s = sin(labelAngle);
  mat2 labelRotMat = mat2(la_c, -la_s, la_s, la_c);
  charPixelPos = labelRotMat * charPixelPos;

  // Snap node center to pixel grid so label/backdrop/attachment move as a unit
  vec2 nodeScreen = vec2(
    (anchorClip.x + 1.0) * u_resolution.x,
    (1.0 - anchorClip.y) * u_resolution.y
  ) * 0.5;
  charPixelPos += (round(nodeScreen) - nodeScreen) * u_labelPixelSnapping;

  // Convert to NDC (flip Y: screen Y-down -> clip Y-up)
  vec2 ndcOffset = vec2(charPixelPos.x, -charPixelPos.y) * 2.0 / u_resolution;
  gl_Position = vec4(anchorClip.xy + ndcOffset, 0.0, 1.0);

  // -------------------------------------------------------------------------
  // Step 5: Texture coordinates
  // -------------------------------------------------------------------------
  v_texCoord = (a_texCoords.xy + cornerOffset * a_texCoords.zw) / u_atlasSize;

  // -------------------------------------------------------------------------
  // Step 6: Pass color
  // -------------------------------------------------------------------------
  v_color = a_color;
  v_color.a *= bias;
}
`);return n}function Qd(){var r=`#version 300 es
precision highp float;

in vec2 v_texCoord;
in vec4 v_color;
in float v_fontScale;

uniform sampler2D u_atlas;
uniform float u_gamma;
uniform float u_sdfBuffer;
uniform float u_pixelRatio;

// Fragment output (single target - picking handled via separate pass)
out vec4 fragColor;

void main() {
  #ifdef PICKING_MODE
    // Labels are not pickable - discard all fragments in picking mode
    fragColor = vec4(0.0);
    discard;
  #else
    // Sample SDF value from atlas (high = inside glyph, low = outside)
    float sdfValue = texture(u_atlas, v_texCoord).a;

    // Edge threshold: 1.0 - cutoff = 0.75 for default cutoff=0.25
    // This is where the glyph edge is located in the SDF
    float edgeThreshold = 1.0 - u_sdfBuffer;

    // Gamma controls the anti-aliasing band width.
    // Scale inversely with font scale so small labels get a wider AA band
    // (smoother) and large labels get a tighter band (sharper).
    float gamma = u_gamma / (u_pixelRatio * v_fontScale);

    // Pure gamma-based anti-aliasing using smoothstep
    // The AA band extends from (threshold - gamma) to (threshold + gamma)
    float alpha = smoothstep(edgeThreshold - gamma, edgeThreshold + gamma, sdfValue);

    // Premultiplied alpha output for correct blending
    float finalAlpha = v_color.a * alpha;
    fragColor = vec4(v_color.rgb * finalAlpha, finalAlpha);
  #endif
}
`;return r}function Jd(){return["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_atlasSize","u_atlas","u_gamma","u_sdfBuffer","u_pixelRatio","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_zoomLabelSizeRatio","u_labelPixelSnapping"]}function ec(){return{vertexShader:Zd(),fragmentShader:Qd(),uniforms:Jd()}}function tc(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:wn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=ec(),c=(function(h){function g(p,b,m){var f,y,x,v;if(ye(this,g),v=Ne(this,g,[p,b,m]),I(v,"atlasTexture",null),I(v,"atlasNeedsUpdate",!1),I(v,"labelGlyphCache",new Map),v.atlasFontSize=ct.fontSize*Kr(),v.atlasManager=new Kt({fontSize:v.atlasFontSize}),v.gamma=.025,v.sdfBuffer=ct.cutoff,v.atlasTexture=p.createTexture(),!v.atlasTexture)throw new Error("NodeLabelProgram: failed to create atlas texture");p.bindTexture(p.TEXTURE_2D,v.atlasTexture),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_WRAP_S,p.CLAMP_TO_EDGE),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_WRAP_T,p.CLAMP_TO_EDGE),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_MIN_FILTER,p.LINEAR),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_MAG_FILTER,p.LINEAR),p.bindTexture(p.TEXTURE_2D,null),v.atlasManager.on(Kt.ATLAS_UPDATED_EVENT,function(){v.atlasNeedsUpdate=!0});var _={family:((f=o.font)===null||f===void 0?void 0:f.family)||"sans-serif",weight:((y=o.font)===null||y===void 0?void 0:y.weight)||"normal",style:((x=o.font)===null||x===void 0?void 0:x.style)||"normal"};return v.defaultFontKey=v.atlasManager.registerFont(_),v}return Ge(g,h),xe(g,[{key:"getDefinition",value:function(){var b=WebGL2RenderingContext,m=b.FLOAT,f=b.UNSIGNED_BYTE,y=b.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d.vertexShader,FRAGMENT_SHADER_SOURCE:d.fragmentShader,METHOD:y,UNIFORMS:d.uniforms,ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:m},{name:"a_charOffset",size:2,type:m},{name:"a_charSize",size:2,type:m},{name:"a_texCoords",size:4,type:m},{name:"a_color",size:4,type:f,normalized:!0},{name:"a_margin",size:1,type:m},{name:"a_positionMode",size:1,type:m},{name:"a_labelWidth",size:1,type:m},{name:"a_labelHeight",size:1,type:m},{name:"a_verticalCenter",size:1,type:m},{name:"a_textHeight",size:1,type:m},{name:"a_labelAngle",size:1,type:m}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:m}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"prepareLabelGlyphs",value:function(b,m){if(m.hidden||!m.text){this.labelGlyphCache.delete(b);return}var f=m.text,y=m.fontKey||this.defaultFontKey;this.atlasManager.ensureGlyphs(f,y);var x=[],v=[],_=0,T=0,w=0,E=V(f),C;try{for(E.s();!(C=E.n()).done;){var R=C.value,G=R.codePointAt(0);if(G===void 0){x.push(void 0),v.push(_);continue}var D=this.atlasManager.getGlyph(G,y);x.push(D),v.push(_),D&&(_+=D.advance,T=Math.max(T,D.bearingY),w=Math.max(w,D.atlasHeight-D.bearingY))}}catch(S){E.e(S)}finally{E.f()}this.labelGlyphCache.set(b,{glyphs:x,xOffsets:v,totalWidth:_,totalHeight:T+w,verticalCenterOffset:(T-w)/2})}},{key:"processCharacter",value:function(b,m,f,y){var x=this.floats,v=this.STRIDE,_=b*v,T=this.labelGlyphCache.get(m.parentKey);if(!T||!T.glyphs[y]){for(var w=0;w<v;w++)x[_+w]=0;return}var E=T.glyphs[y],C=T.xOffsets[y],R=m.size/this.atlasFontSize,G=dt(m.color),D=_;x[D++]=m.nodeIndex,x[D++]=(C+E.bearingX)*R,x[D++]=-E.bearingY*R,x[D++]=E.atlasWidth*R,x[D++]=E.atlasHeight*R,x[D++]=E.atlasX,x[D++]=E.atlasY,x[D++]=E.atlasWidth,x[D++]=E.atlasHeight,x[D++]=G,x[D++]=m.margin,x[D++]=bn[m.position],x[D++]=T.totalWidth*R,x[D++]=m.size,x[D++]=T.verticalCenterOffset*R,x[D++]=T.totalHeight*R,x[D++]=m.labelAngle}},{key:"processLabel",value:function(b,m,f){return this.prepareLabelGlyphs(b,f),Fe(g,"processLabel",this)([b,m,f])}},{key:"updateAtlasTexture",value:function(){if(this.atlasNeedsUpdate){var b=this.normalProgram.gl,m=this.atlasManager.getTextures();if(m.length!==0){var f=m[0];b.bindTexture(b.TEXTURE_2D,this.atlasTexture),b.texImage2D(b.TEXTURE_2D,0,b.RGBA,f.width,f.height,0,b.RGBA,b.UNSIGNED_BYTE,f.data),b.bindTexture(b.TEXTURE_2D,null),this.atlasNeedsUpdate=!1}}}},{key:"setUniforms",value:function(b,m){var f=m.gl,y=m.uniformLocations;f.uniformMatrix3fv(y.u_matrix,!1,b.matrix),f.uniform1f(y.u_sizeRatio,b.sizeRatio),f.uniform1f(y.u_correctionRatio,b.correctionRatio),f.uniform1f(y.u_cameraAngle,b.cameraAngle),f.uniform2f(y.u_resolution,b.width*b.pixelRatio,b.height*b.pixelRatio);var x=this.atlasManager.getTextures();x.length>0?f.uniform2f(y.u_atlasSize,x[0].width,x[0].height):f.uniform2f(y.u_atlasSize,1,1),f.activeTexture(f.TEXTURE0),f.bindTexture(f.TEXTURE_2D,this.atlasTexture),f.uniform1i(y.u_atlas,0),y.u_nodeDataTexture!==void 0&&f.uniform1i(y.u_nodeDataTexture,b.nodeDataTextureUnit),y.u_nodeDataTextureWidth!==void 0&&f.uniform1i(y.u_nodeDataTextureWidth,b.nodeDataTextureWidth),f.uniform1i(y.u_nodeFrameTexture,b.nodeFrameTextureUnit),f.uniform1i(y.u_nodeFrameTextureWidth,b.nodeFrameTextureWidth),f.uniform1f(y.u_gamma,this.gamma),f.uniform1f(y.u_sdfBuffer,this.sdfBuffer),f.uniform1f(y.u_pixelRatio,b.pixelRatio),f.uniform1f(y.u_zoomLabelSizeRatio,1/g.zoomToLabelSizeRatioFunction(b.zoomRatio)),f.uniform1f(y.u_labelPixelSnapping,b.labelPixelSnapping)}},{key:"renderProgram",value:function(b,m){this.updateAtlasTexture(),this.atlasManager.hasPendingGlyphs()&&(this.atlasManager.flush(),this.updateAtlasTexture()),Fe(g,"renderProgram",this)([b,m])}},{key:"registerFont",value:function(b){var m=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"normal",f=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"normal";return this.atlasManager.registerFont({family:b,weight:m,style:f})}},{key:"getAtlasManager",value:function(){return this.atlasManager}},{key:"measureLabel",value:function(b,m,f){var y=f||this.defaultFontKey;this.atlasManager.ensureGlyphs(b,y),this.atlasManager.hasPendingGlyphs()&&this.atlasManager.flush();var x=0,v=0,_=0,T=V(b),w;try{for(T.s();!(w=T.n()).done;){var E=w.value,C=E.codePointAt(0);if(C!==void 0){var R=this.atlasManager.getGlyph(C,y);R&&(x+=R.advance,v=Math.max(v,R.bearingY),_=Math.max(_,R.atlasHeight-R.bearingY))}}}catch(D){T.e(D)}finally{T.f()}var G=m/this.atlasFontSize;return{width:x*G,height:m,textHeight:(v+_)*G}}},{key:"ensureGlyphsReady",value:function(b,m){var f=m||this.defaultFontKey,y=V(b),x;try{for(y.s();!(x=y.n()).done;){var v=x.value;this.atlasManager.ensureGlyphs(v,f)}}catch(_){y.e(_)}finally{y.f()}this.atlasManager.flush()}},{key:"kill",value:function(){var b=this.normalProgram.gl;this.atlasTexture&&(b.deleteTexture(this.atlasTexture),this.atlasTexture=null),this.atlasManager.destroy(),this.labelGlyphCache.clear(),Fe(g,"kill",this)([])}}])})(is);return I(c,"labelMargin",l),I(c,"zoomToLabelSizeRatioFunction",u),new c(r,n,t)}var nc=`#version 300 es
precision highp float;

in float v_edgeDist;

// R32F target: only the .r channel is stored.
out vec4 fragColor;

void main() {
  fragColor = vec4(v_edgeDist, 0.0, 0.0, 0.0);
}
`;function rc(r,n,t){var e=Sa(r),a=An(r).map(function(p){return"uniform ".concat(p.type," ").concat(p.name,";")}).join(`
`),i=Rd(r,t),s=i.code,o=i.multiShape,l=rn(r,n),u=Object.keys(l.specs).map(function(p){return"float v_".concat(p,";")}).join(`
`),d=Yt(l,{varPrefix:"nodeAttr",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),c=d.fetchCode,h=d.varyingAssignments,g=`#version 300 es
precision highp float;

uniform float u_cameraAngle;
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform float u_frameTextureWidth;
uniform float u_frameTextureHeight;
uniform sampler2D u_layerAttributeTexture;
uniform int u_layerAttributeTextureWidth;
uniform int u_layerAttributeTexelsPerNode;
`.concat(a,`

in float a_nodeIndex;     // node-data texture index (also the target frame texel)
in float a_positionMode;  // 0=right 1=left 2=above 3=below 4=over
in float a_labelAngle;    // intrinsic label angle (radians)

out float v_edgeDist;

// Shape attributes (plain globals: this pass is vertex-only)
`).concat(u,`

`).concat(mt,`
`).concat(Nt,`
`).concat(e,`
`).concat(s,`
`).concat(ts,`

void main() {
  int nodeIdx = int(a_nodeIndex);
`).concat(c,`
`).concat(h,`
  `).concat(o?`// Multi-shape: the shape id lives in the node-data texture's .w channel:
  g_shapeId = int(readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx).w);`:"// Single-shape mode, shape id not needed",`

  // Per-node rotation alignment (0 = viewport, 1 = graph).
  vec4 nodeFlags = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  float nodeRotation = nodeFlags.r;
  float labelRotation = nodeFlags.g;

  // Effective angle: intrinsic (style-given) plus the camera angle when the label
  // is graph-aligned. The companions place the box at this same angle.
  float effectiveAngle = a_labelAngle - labelRotation * u_cameraAngle;

  // The "over" mode (4) sits on the node center, so it has no edge distance.
  float edgeDist = 0.0;
  if (a_positionMode < 4.0) {
    vec2 screenDir = getLabelDirection(a_positionMode);
    // Rotate by the effective label angle. Inlined rather than via rotate2D()
    // because the shape SDFs (getShapeGLSLForShapes) already define that helper
    // for multi-shape programs, and redefining it would be a GLSL error.
    float ea_c = cos(effectiveAngle);
    float ea_s = sin(effectiveAngle);
    vec2 rotatedScreenDir = mat2(ea_c, -ea_s, ea_s, ea_c) * screenDir;
    // Screen (Y-down) -> SDF (Y-up).
    vec2 sdfDir = vec2(rotatedScreenDir.x, -rotatedScreenDir.y);
    // Counter-rotate into the shape's local frame for graph-aligned nodes, so the
    // boundary is queried against the shape's actual on-screen orientation.
    float nodeCa = -u_cameraAngle * nodeRotation;
    float nc = cos(nodeCa), ns = sin(nodeCa);
    sdfDir = mat2(nc, -ns, ns, nc) * sdfDir;
    edgeDist = findEdgeDistance(sdfDir, 1.0);
  }
  v_edgeDist = edgeDist;

  // Scatter to this node's texel center in the frame texture.
  float x = mod(a_nodeIndex, u_frameTextureWidth);
  float y = floor(a_nodeIndex / u_frameTextureWidth);
  vec2 ndc = (vec2(x, y) + 0.5) / vec2(u_frameTextureWidth, u_frameTextureHeight) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = 1.0;
}
`);return g}var os=(function(){function r(n,t){ye(this,r),I(this,"uniformLocations",{});var e=t.shapes,a=t.layers,i=t.shapeGlobalIds;if(e.length===0)throw new Error("NodeLabelFramePass: at least one shape must be provided");this.gl=n,this.shapeUniforms=An(e),this.hasAttributeData=Object.keys(rn(e,a).offsets).length>0,this.vertexShader=xa(n,rc(e,a,i)),this.fragmentShader=_a(n,nc),this.program=Ta(n,[this.vertexShader,this.fragmentShader]);var s=["u_cameraAngle","u_nodeDataTexture","u_nodeDataTextureWidth","u_frameTextureWidth","u_frameTextureHeight","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode"].concat(ce(this.shapeUniforms.map(function(f){return f.name}))),o=V(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;this.uniformLocations[u]=n.getUniformLocation(this.program,u)}}catch(f){o.e(f)}finally{o.f()}var d=r.FLOATS_PER_POINT*4;this.vao=n.createVertexArray(),this.buffer=n.createBuffer(),n.bindVertexArray(this.vao),n.bindBuffer(n.ARRAY_BUFFER,this.buffer);var c=V([["a_nodeIndex",0],["a_positionMode",4],["a_labelAngle",8]]),h;try{for(c.s();!(h=c.n()).done;){var g=we(h.value,2),p=g[0],b=g[1],m=n.getAttribLocation(this.program,p);m>=0&&(n.enableVertexAttribArray(m),n.vertexAttribPointer(m,1,n.FLOAT,!1,d,b))}}catch(f){c.e(f)}finally{c.f()}n.bindVertexArray(null)}return xe(r,[{key:"run",value:function(t,e,a,i,s){if(e!==0){var o=this.gl;o.useProgram(this.program),o.bindVertexArray(this.vao),o.bindBuffer(o.ARRAY_BUFFER,this.buffer),o.bufferData(o.ARRAY_BUFFER,t.subarray(0,e*r.FLOATS_PER_POINT),o.DYNAMIC_DRAW);var l=this.uniformLocations;o.uniform1f(l.u_cameraAngle,i.cameraAngle),o.uniform1i(l.u_nodeDataTexture,i.nodeDataTextureUnit),o.uniform1i(l.u_nodeDataTextureWidth,i.nodeDataTextureWidth),o.uniform1f(l.u_frameTextureWidth,a.getTextureWidth()),o.uniform1f(l.u_frameTextureHeight,a.getTextureHeight()),this.hasAttributeData&&s&&(s.bind(_t),l.u_layerAttributeTexture&&o.uniform1i(l.u_layerAttributeTexture,_t),l.u_layerAttributeTextureWidth&&o.uniform1i(l.u_layerAttributeTextureWidth,s.getTextureWidth()),l.u_layerAttributeTexelsPerNode&&o.uniform1i(l.u_layerAttributeTexelsPerNode,s.getTexelsPerItem()));var u=V(this.shapeUniforms),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;Aa(o,this.uniformLocations[c.name],c)}}catch(h){u.e(h)}finally{u.f()}a.bindAsRenderTarget(),o.disable(o.BLEND),o.disable(o.DEPTH_TEST),o.drawArrays(o.POINTS,0,e),o.bindFramebuffer(o.FRAMEBUFFER,null),o.bindVertexArray(null)}}},{key:"kill",value:function(){var t=this.gl;t.deleteProgram(this.program),t.deleteShader(this.vertexShader),t.deleteShader(this.fragmentShader),t.deleteBuffer(this.buffer),t.deleteVertexArray(this.vao)}}])})();I(os,"FLOATS_PER_POINT",3);function ac(r,n,t,e,a){var i,s=e.label,o=s===void 0?{}:s,l=e.shapes;if(l.length===0)throw new Error("createNodeProgram: at least one shape must be provided in 'shapes'");var u={},d=[],c;l.forEach(function(w,E){var C=bd(w);E===0&&(c=C),u[w.name]=E,d[E]=qn(C)});var h=ce(e.layers),g=gi({shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0,antialias:a}),p=tc(r,null,t,{label:o}),b=Hd(r,null,t,{shapes:l,layers:h,getAttributeTexture:function(){return T.getAttributeTexture()},label:o,shapeGlobalIds:l.length>1?d:void 0}),m=qd(r,n,t,{label:o}),f=e.labelAttachments&&Object.keys(e.labelAttachments).length>0?Nd(r,null,t,{label:o}):null,y=new os(r,{shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0}),x=dr(l,h),v=et(x),_=(i=(function(w){function E(C,R,G){var D;ye(this,E),D=Ne(this,E,[C,R,G]),I(D,"layerLifecycles",new Map),I(D,"layersNeedingRegeneration",new Set),I(D,"attrDescriptors",[]),D._pickingBuffer=R;var S=_.layerTextures.get(C);S||(S=new sr(C,v),_.layerTextures.set(C,S)),D.layerAttributeTexture=S;var N=_.textureRefCounts.get(C)||0;_.textureRefCounts.set(C,N+1),D.packedAttributeData=new Float32Array(v.floatsPerItem),h.forEach(function(L,A){if(L.lifecycle){var F={gl:C,renderer:{refresh:function(){return G.refresh()}},getUniformLocation:function($){return C.getUniformLocation(D.normalProgram.program,$)},requestShaderRegeneration:function(){D.layersNeedingRegeneration.add(A)},requestRefresh:function(){G.refresh()}},P=L.lifecycle(F);D.layerLifecycles.set(A,P)}}),D.layerLifecycles.forEach(function(L){var A;(A=L.init)===null||A===void 0||A.call(L)});var z=new Map;return D.layerLifecycles.forEach(function(L,A){L.getAttributeData&&z.set(A,L)}),D.attrDescriptors=lr(x,v,z),D}return Ge(E,w),xe(E,[{key:"getDefinition",value:function(){var R=WebGL2RenderingContext,G=R.FLOAT,D=R.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:g.vertexShader,FRAGMENT_SHADER_SOURCE:g.fragmentShader,METHOD:D,UNIFORMS:g.uniforms,ATTRIBUTES:g.attributes,CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:G}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"maybeRegenerateShaders",value:function(){var R=this;if(this.layersNeedingRegeneration.size!==0){h=h.map(function(A,F){if(R.layersNeedingRegeneration.has(F)){var P=R.layerLifecycles.get(F);if(P!=null&&P.regenerate){var M=P.regenerate();return Y(Y({},M),{},{lifecycle:A.lifecycle})}}return A}),this.layersNeedingRegeneration.clear(),g=gi({shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0,antialias:this.renderer.getSetting("antialiasNodes")});var G=this.normalProgram.gl,D=this.normalProgram,S=D.program,N=D.buffer,z=D.vertexShader,L=D.fragmentShader;G.deleteProgram(S),G.deleteBuffer(N),G.deleteShader(z),G.deleteShader(L),this.normalProgram=this.getProgramInfo("normal",G,g.vertexShader,g.fragmentShader,this._pickingBuffer)}}},{key:"getAttributeTexture",value:function(){return this.layerAttributeTexture}},{key:"uploadLayerTexture",value:function(){this.layerAttributeTexture.upload()}},{key:"process",value:function(R,G,D,S){var N=G*this.STRIDE;if(D.visibility==="hidden"){for(var z=N+this.STRIDE;N<z;N++)this.floats[N]=0;this.floats[G*this.STRIDE]=rs;return}this.processVisibleItem(Qn(R),N,D,S)}},{key:"processVisibleItem",value:function(R,G,D,S){var N,z=this.floats,L=this.ints;if(z[G++]=S,L[G++]=R,z[G++]=(N=D.opacity)!==null&&N!==void 0?N:1,v.floatsPerItem!==0){var A=this.packedAttributeData;ur(this.attrDescriptors,D,A,D.color,this.layerLifecycles,0),this.layerAttributeTexture.updateAllAttributesAtRow(S,A)}}},{key:"setUniforms",value:function(R,G){var D=this,S=G.gl,N=G.uniformLocations;N.u_matrix&&S.uniformMatrix3fv(N.u_matrix,!1,R.matrix),N.u_sizeRatio&&S.uniform1f(N.u_sizeRatio,R.sizeRatio),N.u_correctionRatio&&S.uniform1f(N.u_correctionRatio,R.correctionRatio),N.u_pickingPadding&&S.uniform1f(N.u_pickingPadding,R.nodePickingPadding),N.u_cameraAngle&&S.uniform1f(N.u_cameraAngle,R.cameraAngle),N.u_nodeDataTexture&&S.uniform1i(N.u_nodeDataTexture,R.nodeDataTextureUnit),N.u_nodeDataTextureWidth&&S.uniform1i(N.u_nodeDataTextureWidth,R.nodeDataTextureWidth),N.u_layerAttributeTexture&&(this.layerAttributeTexture.bind(_t),S.uniform1i(N.u_layerAttributeTexture,_t)),N.u_layerAttributeTextureWidth&&S.uniform1i(N.u_layerAttributeTextureWidth,this.layerAttributeTexture.getTextureWidth()),N.u_layerAttributeTexelsPerNode&&S.uniform1i(N.u_layerAttributeTexelsPerNode,this.layerAttributeTexture.getTexelsPerItem()),l.forEach(function(z){z.uniforms.forEach(function(L){D.setTypedUniform(L,G)})}),h.forEach(function(z){z.uniforms.forEach(function(L){D.setTypedUniform(L,G)})})}},{key:"render",value:function(R,G,D){this.maybeRegenerateShaders(),Fe(E,"render",this)([R,G,D])}},{key:"renderProgram",value:function(R,G){var D=G.gl,S=G.program;D.useProgram(S),G===this.normalProgram&&this.layerLifecycles.forEach(function(N){var z;(z=N.beforeRender)===null||z===void 0||z.call(N)}),Fe(E,"renderProgram",this)([R,G])}},{key:"kill",value:function(){this.layerLifecycles.forEach(function(D){var S;(S=D.kill)===null||S===void 0||S.call(D)}),this.layerLifecycles.clear();var R=this.normalProgram.gl,G=(_.textureRefCounts.get(R)||1)-1;G<=0?(this.layerAttributeTexture.kill(),_.layerTextures.delete(R),_.textureRefCounts.delete(R)):_.textureRefCounts.set(R,G),Fe(E,"kill",this)([])}}])})(St),I(i,"layerTextures",new WeakMap),I(i,"textureRefCounts",new WeakMap),i),T=new _(r,null,t);return{nodeProgram:T,labelProgram:p,backdropProgram:b,labelBackgroundProgram:m,attachmentProgram:f,framePass:y,shapeSlug:c,shapeNameToIndex:l.length>1?u:void 0,shapeGlobalIds:l.length>1?d:void 0}}var Tt=6;function Rn(r){var n=r.offsets,t=r.specs,e=r.floatsPerItem,a=Object.keys(n);if(a.length===0||e===0)return{uniformDeclarations:"",uniformNames:[],vertexVaryingDeclarations:"",fragmentVaryingDeclarations:"",fetchCode:"",varyingAssignments:""};var i=`
uniform sampler2D u_edgeAttributeTexture;
uniform int u_edgeAttributeTextureWidth;
uniform int u_edgeAttributeTexelsPerEdge;`,s=["u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"],o=a.map(function(g){var p=t[g].size===1?"float":"vec".concat(t[g].size);return"".concat(p," v_").concat(g,";")}),l=o.map(function(g){return"out ".concat(g)}).join(`
`),u=o.map(function(g){return"in ".concat(g)}).join(`
`),d=Yt(r,{varPrefix:"attr",baseTexelExpr:"edgeIdx * u_edgeAttributeTexelsPerEdge",textureWidthUniform:"u_edgeAttributeTextureWidth",textureSamplerUniform:"u_edgeAttributeTexture"}),c=d.fetchCode,h=d.varyingAssignments;return{uniformDeclarations:i,uniformNames:s,vertexVaryingDeclarations:l,fragmentVaryingDeclarations:u,fetchCode:c,varyingAssignments:h}}function ic(r){return`
float findSourceClampT_`.concat(r,`(vec2 source, float sourceSize, int sourceShapeId, float sourceRotateAlign, vec2 target, float margin) {
  float lo = 0.0, hi = 0.5;
  float nodeExtent = sourceSize * u_correctionRatio / u_sizeRatio * 2.0;
  float effectiveSize = 1.0 - u_correctionRatio / nodeExtent;

  // Counter-rotate the query point so viewport-aligned nodes (rotateAlign=0) are
  // clamped against their on-screen orientation; graph-aligned nodes skip it.
  float ca = u_cameraAngle * (1.0 - sourceRotateAlign);
  float rc = cos(ca), rs = sin(ca);
  mat2 rot = mat2(rc, -rs, rs, rc);

  for (int i = 0; i < 12; i++) {
    float mid = (lo + hi) * 0.5;
    vec2 pos = path_`).concat(r,`_position(mid, source, target);
    vec2 localPos = rot * ((pos - source) / nodeExtent);
    float sdf = querySDF(sourceShapeId, localPos, effectiveSize);
    if (sdf < 0.0) lo = mid;
    else hi = mid;
  }

  float pathLen = path_`).concat(r,`_length(source, target);
  float marginT = (margin * u_correctionRatio / u_sizeRatio) / pathLen;
  return (lo + hi) * 0.5 + marginT;
}
`)}function oc(r){return`
float findTargetClampT_`.concat(r,`(vec2 source, vec2 target, float targetSize, int targetShapeId, float targetRotateAlign, float margin) {
  float lo = 0.5, hi = 1.0;
  float nodeExtent = targetSize * u_correctionRatio / u_sizeRatio * 2.0;
  float effectiveSize = 1.0 - u_correctionRatio / nodeExtent;

  // See findSourceClampT_ for the rotation rationale.
  float ca = u_cameraAngle * (1.0 - targetRotateAlign);
  float rc = cos(ca), rs = sin(ca);
  mat2 rot = mat2(rc, -rs, rs, rc);

  for (int i = 0; i < 12; i++) {
    float mid = (lo + hi) * 0.5;
    vec2 pos = path_`).concat(r,`_position(mid, source, target);
    vec2 localPos = rot * ((pos - target) / nodeExtent);
    float sdf = querySDF(targetShapeId, localPos, effectiveSize);
    if (sdf < 0.0) hi = mid;
    else lo = mid;
  }

  float pathLen = path_`).concat(r,`_length(source, target);
  float marginT = (margin * u_correctionRatio / u_sizeRatio) / pathLen;
  return (lo + hi) * 0.5 - marginT;
}
`)}function ss(r){return`
// Auto-generated numerical tangent (from position via finite differences)
vec2 path_`.concat(r,`_tangent(float t, vec2 source, vec2 target) {
  float epsilon = 0.001;
  float t1 = max(0.0, t - epsilon);
  float t2 = min(1.0, t + epsilon);
  vec2 p1 = path_`).concat(r,`_position(t1, source, target);
  vec2 p2 = path_`).concat(r,`_position(t2, source, target);
  return normalize(p2 - p1);
}

// Auto-generated normal (perpendicular to tangent)
vec2 path_`).concat(r,`_normal(float t, vec2 source, vec2 target) {
  vec2 tangent = path_`).concat(r,`_tangent(t, source, target);
  return vec2(-tangent.y, tangent.x);
}
`)}function sc(r){return`
// Auto-generated path length (samples position 16 times)
float path_`.concat(r,`_length(vec2 source, vec2 target) {
  float len = 0.0;
  vec2 prev = path_`).concat(r,`_position(0.0, source, target);
  for (int i = 1; i <= 16; i++) {
    float t = float(i) / 16.0;
    vec2 curr = path_`).concat(r,`_position(t, source, target);
    len += length(curr - prev);
    prev = curr;
  }
  return len;
}
`)}function lc(r){return`
// Auto-generated closest_t (coarse sample + ternary search)
float path_`.concat(r,`_closest_t(vec2 p, vec2 source, vec2 target) {
  // Coarse search: find best among 10 samples
  float bestT = 0.0;
  float bestDist = 1e10;
  for (int i = 0; i <= 10; i++) {
    float t = float(i) / 10.0;
    vec2 pos = path_`).concat(r,`_position(t, source, target);
    float d = length(p - pos);
    if (d < bestDist) {
      bestDist = d;
      bestT = t;
    }
  }

  // Refine with ternary search
  float lo = max(0.0, bestT - 0.1);
  float hi = min(1.0, bestT + 0.1);
  for (int i = 0; i < 10; i++) {
    float mid1 = lo + (hi - lo) / 3.0;
    float mid2 = hi - (hi - lo) / 3.0;
    float d1 = length(p - path_`).concat(r,`_position(mid1, source, target));
    float d2 = length(p - path_`).concat(r,`_position(mid2, source, target));
    if (d1 < d2) {
      hi = mid2;
    } else {
      lo = mid1;
    }
  }
  return (lo + hi) * 0.5;
}
`)}function uc(r){return`
// Auto-generated signed distance (via closest_t + normal)
float path_`.concat(r,`_distance(vec2 p, vec2 source, vec2 target) {
  float closestT = path_`).concat(r,`_closest_t(p, source, target);
  vec2 closest = path_`).concat(r,`_position(closestT, source, target);
  vec2 diff = p - closest;
  float dist = length(diff);
  if (dist < 0.0001) return 0.0;

  // Get normal at closest point
  vec2 normal = path_`).concat(r,`_normal(closestT, source, target);
  return dist * sign(dot(diff, normal));
}
`)}function dc(r){return`
// Auto-generated t_at_distance (binary search)
float path_`.concat(r,`_t_at_distance(float targetDist, vec2 source, vec2 target) {
  if (targetDist <= 0.0) return 0.0;

  float totalLen = path_`).concat(r,`_length(source, target);
  if (targetDist >= totalLen) return 1.0;

  // Binary search for t
  float lo = 0.0, hi = 1.0;
  for (int i = 0; i < 12; i++) {
    float mid = (lo + hi) * 0.5;

    // Compute arc length from 0 to mid
    float arcLen = 0.0;
    vec2 prev = path_`).concat(r,`_position(0.0, source, target);
    for (int j = 1; j <= 8; j++) {
      float t = mid * float(j) / 8.0;
      vec2 curr = path_`).concat(r,`_position(t, source, target);
      arcLen += length(curr - prev);
      prev = curr;
    }

    if (arcLen < targetDist) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) * 0.5;
}
`)}function Gn(r,n){var t=new RegExp("\\b(float|vec[234]|void|int|bool)\\s+".concat(n,"\\s*\\("));return t.test(r)}function ls(r,n){var t=[];return Gn(n,"path_".concat(r,"_length"))||t.push(sc(r)),Gn(n,"path_".concat(r,"_closest_t"))||t.push(lc(r)),Gn(n,"path_".concat(r,"_distance"))||t.push(uc(r)),Gn(n,"path_".concat(r,"_t_at_distance"))||t.push(dc(r)),t.length>0?`
// ============================================================================
// Auto-generated fallback functions (path only provided position)
// ============================================================================
`.concat(t.join(`
`)):""}function us(r){var n,t,e,a=r.paths,i=r.layers,s=(n=r.extremities)!==null&&n!==void 0?n:[];if(a.length===0)throw new Error("At least one path is required in 'paths'");if(i.length===0)throw new Error("At least one layer is required in 'layers'");var o=(t=r.defaultHead)!==null&&t!==void 0?t:"none",l=(e=r.defaultTail)!==null&&e!==void 0?e:"none";return{paths:a,extremities:s,layers:i,path:a[0],layer:i[0],defaultHead:o,defaultTail:l}}var ds=WebGL2RenderingContext,xn=ds.FLOAT,mi=ds.UNSIGNED_BYTE;function cc(r,n,t){var e=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"]),a=new Set(e);return r.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),n.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),t.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),Array.from(a)}function Da(r){var n=new Set,t=[],e=V(r),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;n.has(i.name)||(n.add(i.name),t.push("// Path: ".concat(i.name)),t.push(i.glsl),t.push(ss(i.name)),t.push(ls(i.name,i.glsl)))}}catch(s){e.e(s)}finally{e.f()}return t.join(`

`)}function hc(r){var n=[],t=V(r),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.push("// Extremity: ".concat(a.name)),n.push(a.glsl)}}catch(i){t.e(i)}finally{t.f()}return n.join(`

`)}var fc=[{queryName:"queryPathPosition",pathFunc:"position",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathTangent",pathFunc:"tangent",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathNormal",pathFunc:"normal",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathLength",pathFunc:"length",returnType:"float",params:"vec2 source, vec2 target",args:"source, target"},{queryName:"queryPathClosestT",pathFunc:"closest_t",returnType:"float",params:"vec2 p, vec2 source, vec2 target",args:"p, source, target"}];function gc(r,n){var t=n.queryName,e=n.pathFunc,a=n.returnType,i=n.params,s=n.args;if(r.length===1)return"".concat(a," ").concat(t,"(int pathId, ").concat(i,`) {
  return path_`).concat(r[0].name,"_").concat(e,"(").concat(s,`);
}`);var o=r.map(function(l,u){return"    case ".concat(u,": return path_").concat(l.name,"_").concat(e,"(").concat(s,");")}).join(`
`);return"".concat(a," ").concat(t,"(int pathId, ").concat(i,`) {
  switch (pathId) {
`).concat(o,`
    default: return path_`).concat(r[0].name,"_").concat(e,"(").concat(s,`);
  }
}`)}function Ca(r){return fc.map(function(n){return gc(r,n)}).join(`

`)}function pc(r){if(r.length===1)return`float queryExtremitySDF(int extremityId, vec2 uv, float lengthRatio, float widthRatio) {
  return extremity_`.concat(r[0].name,`(uv, lengthRatio, widthRatio);
}`);var n=r.map(function(t,e){return"    case ".concat(e,": return extremity_").concat(t.name,"(uv, lengthRatio, widthRatio);")}).join(`
`);return`float queryExtremitySDF(int extremityId, vec2 uv, float lengthRatio, float widthRatio) {
  switch (extremityId) {
`.concat(n,`
    default: return extremity_`).concat(r[0].name,`(uv, lengthRatio, widthRatio);
  }
}`)}function vc(r){var n=[],t=V(r),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.push(ic(a.name)),n.push(oc(a.name))}}catch(o){t.e(o)}finally{t.f()}if(r.length===1)n.push(`
float queryFindSourceClampT(int pathId, vec2 source, float sourceSize, int sourceShapeId, float sourceRotateAlign, vec2 target, float margin) {
  return findSourceClampT_`.concat(r[0].name,`(source, sourceSize, sourceShapeId, sourceRotateAlign, target, margin);
}

float queryFindTargetClampT(int pathId, vec2 source, vec2 target, float targetSize, int targetShapeId, float targetRotateAlign, float margin) {
  return findTargetClampT_`).concat(r[0].name,`(source, target, targetSize, targetShapeId, targetRotateAlign, margin);
}`));else{var i=r.map(function(o,l){return"    case ".concat(l,": return findSourceClampT_").concat(o.name,"(source, sourceSize, sourceShapeId, sourceRotateAlign, target, margin);")}).join(`
`),s=r.map(function(o,l){return"    case ".concat(l,": return findTargetClampT_").concat(o.name,"(source, target, targetSize, targetShapeId, targetRotateAlign, margin);")}).join(`
`);n.push(`
float queryFindSourceClampT(int pathId, vec2 source, float sourceSize, int sourceShapeId, float sourceRotateAlign, vec2 target, float margin) {
  switch (pathId) {
`.concat(i,`
    default: return findSourceClampT_`).concat(r[0].name,`(source, sourceSize, sourceShapeId, sourceRotateAlign, target, margin);
  }
}

float queryFindTargetClampT(int pathId, vec2 source, vec2 target, float targetSize, int targetShapeId, float targetRotateAlign, float margin) {
  switch (pathId) {
`).concat(s,`
    default: return findTargetClampT_`).concat(r[0].name,`(source, target, targetSize, targetShapeId, targetRotateAlign, margin);
  }
}`))}return n.join(`

`)}function mc(r,n,t,e,a){var i=et([].concat(ce(r),ce(t))),s=Rn(i),o=rn(e,a),l=Object.keys(o.offsets),u=function(w){var E=o.specs[w].size;return E===1?"float":"vec".concat(E)},d=l.map(function(T){return"".concat(u(T)," v_source_").concat(T,`;
`).concat(u(T)," v_target_").concat(T,";")}).join(`
`),c=Yt(o,{varPrefix:"srcNodeAttr",baseTexelExpr:"srcIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture",outputPrefix:"v_source_"}),h=Yt(o,{varPrefix:"tgtNodeAttr",baseTexelExpr:"tgtIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture",outputPrefix:"v_target_"}),g=l.map(function(T){return"".concat(u(T)," g_").concat(T,";")}).join(`
`),p=l.map(function(T){return"  g_".concat(T," = v_source_").concat(T,";")}).join(`
`),b=l.map(function(T){return"  g_".concat(T," = v_target_").concat(T,";")}).join(`
`),m=new Set,f=[],y=function(w){m.has(w.name)||(m.add(w.name),f.push("uniform ".concat(w.type," ").concat(w.name,";")))};r.forEach(function(T){return T.uniforms.forEach(y)}),n.forEach(function(T){return T.uniforms.forEach(y)});var x=n.map(function(T){return Le(T.widthFactor)}).join(", "),v=Math.max.apply(Math,ce(r.map(function(T){return T.minBodyLengthRatio||0}))),_=`#version 300 es

// Node and edge data textures
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_edgeDataTexture;
uniform int u_edgeDataTextureWidth;

// Edge attribute texture (for path-specific attributes like curvature)
`.concat(s.uniformDeclarations,`

// Node attribute texture (for node shape attributes)
uniform sampler2D u_layerAttributeTexture;
uniform int u_layerAttributeTextureWidth;
uniform int u_layerAttributeTexelsPerNode;

// Render params needed for clamping
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
uniform float u_minEdgeThickness;

// Edge-frame texture dimensions, for scattering each point to its texel
uniform float u_frameTextureWidth;
uniform float u_frameTextureHeight;

// Custom path/extremity uniforms
`).concat(f.join(`
`),`

// Path attribute varyings — assigned so path functions can read them as globals
`).concat(s.vertexVaryingDeclarations,`

// Node size varyings — read by path functions like loop
out float v_sourceNodeSize;
out float v_targetNodeSize;

// Node shape attributes per endpoint, and the ones querySDF reads
`).concat(d,`
`).concat(g,`

// Scattered output written to the edge-frame texel: [tStart, tEnd, straightenFactor, pathLength]
out vec4 v_clamp;

// Extremity width factor array (needed for extremityScale computation)
const float EXTREMITY_WIDTH_FACTORS[`).concat(n.length,"] = float[](").concat(x,`);

// Node-data fetch helpers (geometry texel + rotation-flags texel)
`).concat(mt,`
`).concat(Nt,`

// Shape SDFs for node boundary clamping
`).concat(yd(),`
`).concat(xd(new Set(l)),`

// Path functions
`).concat(Da(r),`
`).concat(Ca(r),`
`).concat(vc(r),`

void main() {
  // One point per edge-data row; the row index is the edge-frame texel target.
  int edgeIdx = gl_VertexID;
  int texel0Idx = edgeIdx * 2;
  int texel1Idx = edgeIdx * 2 + 1;
  ivec2 edgeTexCoord0 = ivec2(texel0Idx % u_edgeDataTextureWidth, texel0Idx / u_edgeDataTextureWidth);
  ivec2 edgeTexCoord1 = ivec2(texel1Idx % u_edgeDataTextureWidth, texel1Idx / u_edgeDataTextureWidth);
  vec4 edgeData0 = texelFetch(u_edgeDataTexture, edgeTexCoord0, 0);
  vec4 edgeData1 = texelFetch(u_edgeDataTexture, edgeTexCoord1, 0);

  int srcIdx = int(edgeData0.x);
  int tgtIdx = int(edgeData0.y);
  float a_thickness = edgeData0.z;
  float a_headLengthRatio = edgeData1.x;
  float a_tailLengthRatio = edgeData1.y;
  int pathId = int(edgeData1.z);
  int extremityPacked = int(edgeData1.w);
  int headId = extremityPacked >> 4;
  int tailId = extremityPacked & 15;

  // Fetch path/layer attributes and assign to path-function globals
`).concat(s.fetchCode,`
`).concat(s.varyingAssignments,`

  // Fetch node shape attributes for both endpoints
`).concat(c.fetchCode,`
`).concat(c.varyingAssignments,`
`).concat(h.fetchCode,`
`).concat(h.varyingAssignments,`

  // Fetch node geometry (texel 0) and rotation flags (texel 1).
  vec4 srcNodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, srcIdx);
  vec4 tgtNodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, tgtIdx);

  vec2 a_source = srcNodeData.xy;
  vec2 a_target = tgtNodeData.xy;
  float a_sourceSize = srcNodeData.z;
  float a_targetSize = tgtNodeData.z;
  float a_sourceShapeId = srcNodeData.w;
  float a_targetShapeId = tgtNodeData.w;
  // Per-node rotation alignment (0 = viewport, 1 = graph), for boundary clamping.
  float a_sourceRotateAlign = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, srcIdx).r;
  float a_targetRotateAlign = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, tgtIdx).r;

  v_sourceNodeSize = a_sourceSize;
  v_targetNodeSize = a_targetSize;

  float headLengthRatio = a_headLengthRatio;
  float tailLengthRatio = a_tailLengthRatio;
  float headWidthFactor = EXTREMITY_WIDTH_FACTORS[headId];
  float tailWidthFactor = EXTREMITY_WIDTH_FACTORS[tailId];
  float minBodyLengthRatio = `).concat(Le(v),`;

  // Thickness in WebGL units (needed to compute clamping margin and extremity lengths)
  float pixelsThickness = max(a_thickness, u_minEdgeThickness * u_sizeRatio);
  float webGLThickness = pixelsThickness * u_correctionRatio / u_sizeRatio;

  // SDF clamping: find where the edge body meets the node boundaries. Always
  // searched (ungated) so labels get a true boundary clamp; the body re-applies
  // its extremity gating in-shader.
`).concat(p,`
  float tStart = queryFindSourceClampT(pathId, a_source, a_sourceSize, int(a_sourceShapeId), a_sourceRotateAlign, a_target, 0.0);
`).concat(b,`
  float tEnd = queryFindTargetClampT(pathId, a_source, a_target, a_targetSize, int(a_targetShapeId), a_targetRotateAlign, 0.0);

  // straightenFactor (frame .z) is consumed only by the body, which runs to the
  // node center when an extremity is absent. Derive the straightening math from
  // these gated clamps — not the ungated boundary ones above — so it matches the
  // geometry it drives. The ungated tStart/tEnd remain what labels read.
  float bodyTStart = tailLengthRatio > 0.0 ? tStart : 0.0;
  float bodyTEnd = headLengthRatio > 0.0 ? tEnd : 1.0;

  // Path length and zone boundaries (needed for straightening check)
  float pathLength = queryPathLength(pathId, a_source, a_target);
  float visibleLength = pathLength * (bodyTEnd - bodyTStart);

  float headLength = headLengthRatio * webGLThickness;
  float tailLength = tailLengthRatio * webGLThickness;
  float minBodyLength = minBodyLengthRatio * webGLThickness;

  float totalNeededLength = headLength + tailLength + minBodyLength;
  float extremityScale = 1.0;
  if (totalNeededLength > visibleLength && totalNeededLength > 0.0001) {
    extremityScale = visibleLength / totalNeededLength;
    headLength *= extremityScale;
    tailLength *= extremityScale;
  }

  float headLengthT = pathLength > 0.0001 ? headLength / pathLength : 0.0;
  float tailLengthT = pathLength > 0.0001 ? tailLength / pathLength : 0.0;

  float tTailEnd = bodyTStart + tailLengthT;
  float tHeadStart = bodyTEnd - headLengthT;
  if (tTailEnd > tHeadStart) {
    float mid = (bodyTStart + bodyTEnd) * 0.5;
    tTailEnd = mid;
    tHeadStart = mid;
  }

  // Straighten factor: blend toward straight line when path twists in extremity zones
  float straightenFactor = 0.0;
  {
    float maxDeviation = 0.0;
    if (tailLengthT > 0.0001) {
      vec2 tailTang = queryPathTangent(pathId, tTailEnd, a_source, a_target);
      vec2 tailChord = queryPathPosition(pathId, bodyTStart, a_source, a_target)
                     - queryPathPosition(pathId, tTailEnd, a_source, a_target);
      float tailChordLen = length(tailChord);
      if (tailChordLen > 0.0001) {
        maxDeviation = max(maxDeviation, 1.0 - dot(-tailTang, tailChord / tailChordLen));
      }
    }
    if (headLengthT > 0.0001) {
      vec2 headTang = queryPathTangent(pathId, tHeadStart, a_source, a_target);
      vec2 headChord = queryPathPosition(pathId, bodyTEnd, a_source, a_target)
                     - queryPathPosition(pathId, tHeadStart, a_source, a_target);
      float headChordLen = length(headChord);
      if (headChordLen > 0.0001) {
        maxDeviation = max(maxDeviation, 1.0 - dot(headTang, headChord / headChordLen));
      }
    }
    straightenFactor = smoothstep(0.035, 0.5, maxDeviation);
  }

  // When straightening, blend the ungated tStart/tEnd (the label-facing clamps)
  // toward straight-line clamp positions.
  if (straightenFactor > 0.001) {
    if (tailLengthRatio > 0.0) {
`).concat(p,`
      float srcExtent = a_sourceSize * u_correctionRatio / u_sizeRatio * 2.0;
      float srcEffective = 1.0 - u_correctionRatio / srcExtent;
      float srcCa = u_cameraAngle * (1.0 - a_sourceRotateAlign);
      mat2 srcRot = mat2(cos(srcCa), -sin(srcCa), sin(srcCa), cos(srcCa));
      float lo = 0.0, hi = 0.5;
      for (int i = 0; i < 12; i++) {
        float mid = (lo + hi) * 0.5;
        vec2 pos = mix(a_source, a_target, mid);
        vec2 localPos = srcRot * ((pos - a_source) / srcExtent);
        float sdf = querySDF(int(a_sourceShapeId), localPos, srcEffective);
        if (sdf < 0.0) lo = mid; else hi = mid;
      }
      tStart = mix(tStart, (lo + hi) * 0.5, straightenFactor);
    }
    if (headLengthRatio > 0.0) {
`).concat(b,`
      float tgtExtent = a_targetSize * u_correctionRatio / u_sizeRatio * 2.0;
      float tgtEffective = 1.0 - u_correctionRatio / tgtExtent;
      float tgtCa = u_cameraAngle * (1.0 - a_targetRotateAlign);
      mat2 tgtRot = mat2(cos(tgtCa), -sin(tgtCa), sin(tgtCa), cos(tgtCa));
      float lo = 0.5, hi = 1.0;
      for (int i = 0; i < 12; i++) {
        float mid = (lo + hi) * 0.5;
        vec2 pos = mix(a_source, a_target, mid);
        vec2 localPos = tgtRot * ((pos - a_target) / tgtExtent);
        float sdf = querySDF(int(a_targetShapeId), localPos, tgtEffective);
        if (sdf < 0.0) hi = mid; else lo = mid;
      }
      tEnd = mix(tEnd, (lo + hi) * 0.5, straightenFactor);
    }
  }

  v_clamp = vec4(tStart, tEnd, straightenFactor, pathLength);

  // Scatter this point to its edge's texel center in the frame texture.
  float x = mod(float(edgeIdx), u_frameTextureWidth);
  float y = floor(float(edgeIdx) / u_frameTextureWidth);
  vec2 ndc = (vec2(x, y) + 0.5) / vec2(u_frameTextureWidth, u_frameTextureHeight) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = 1.0;
}
`);return _}var zn=0,bi=1,Mn=2;function bc(r,n,t){var e=[];t&&(e.push([zn,0,-1],[zn,0,1]),e.push([zn,1,-1],[zn,1,1]));for(var a=0;a<=r;a++){var i=a/r;e.push([bi,i,-1],[bi,i,1])}return n&&(e.push([Mn,0,-1],[Mn,0,1]),e.push([Mn,1,-1],[Mn,1,1])),{data:e,attributes:[{name:"a_zone",size:1,type:xn},{name:"a_zoneT",size:1,type:xn},{name:"a_side",size:1,type:xn}],verticesPerEdge:e.length}}function yc(r,n,t,e){var a=et([].concat(ce(r),ce(t))),i=Rn(a),s=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding","u_nodeDataTexture"]),o=new Set,l=[],u=function(f){!s.has(f.name)&&!o.has(f.name)&&(o.add(f.name),l.push("uniform ".concat(f.type," ").concat(f.name,";")))};r.forEach(function(m){return m.uniforms.forEach(u)}),n.forEach(function(m){return m.uniforms.forEach(u)}),t.forEach(function(m){return m.uniforms.forEach(u)});var d=e.map(function(m){var f=m.size===1?"float":"vec".concat(m.size);return"in ".concat(f," ").concat(m.name,";")}).join(`
`),c=n.map(function(m){return Le(m.widthFactor)}).join(", "),h=Math.max.apply(Math,ce(r.map(function(m){return m.minBodyLengthRatio||0}))),g=t.some(function(m){return m.needsNodeColors}),p=r.some(function(m){return m.needsNodeSize}),b=`#version 300 es

// Constant attributes (per vertex)
`.concat(d,`

// Per-edge attributes
// Edge data (source/target indices, thickness, extremity ratios, path/extremity IDs)
// is fetched from edge data texture via edge index
in float a_edgeIndex;   // Index into edge data texture
in vec4 a_color;        // Edge color
in vec4 a_id;           // Edge ID for picking
in float a_opacity;     // Edge opacity

// Standard uniforms
uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_zoomRatio;
uniform float u_pixelRatio;
uniform float u_cameraAngle;
uniform float u_minEdgeThickness;
#ifdef PICKING_MODE
uniform float u_pickingPadding;
#endif
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_edgeDataTexture;
uniform int u_edgeDataTextureWidth;
uniform sampler2D u_edgeFrameTexture;
uniform int u_edgeFrameTextureWidth;

// Edge path attribute texture uniforms
`).concat(i.uniformDeclarations,`

// Custom uniforms
`).concat(l.join(`
`),`

// Standard varyings
out vec4 v_color;
out float v_opacity;
out vec4 v_id;
out float v_thickness;       // Edge body thickness (in consistent units)
out float v_t;
out float v_tStart;
out float v_tEnd;
out float v_side;
out float v_antialiasingWidth;  // Anti-aliasing width (normalized: u_correctionRatio / thickness)
out vec2 v_source;
out vec2 v_target;
out float v_edgeLength;
`).concat(p?`
out float v_sourceNodeSize;  // Source node size (mirrored in labels/generator.ts as plain float)
out float v_targetNodeSize;  // Target node size (mirrored in labels/generator.ts as plain float)`:"",`
`).concat(g?`
out vec4 v_sourceColor;
out vec4 v_targetColor;`:"",`
// Zone varyings
out float v_zone;            // 0=tail, 1=body, 2=head
out float v_zoneT;           // Position within zone [0,1]
out float v_headLengthRatio; // Head length as ratio of thickness
out float v_tailLengthRatio; // Tail length as ratio of thickness
out float v_headWidthRatio;  // Head width factor
out float v_tailWidthRatio;  // Tail width factor

// Multi-path/extremity varyings
flat out int v_pathId;
flat out int v_headId;
flat out int v_tailId;

// Path/layer attribute varyings (fetched from edge attribute texture)
`).concat(i.vertexVaryingDeclarations,`

const float bias = 255.0 / 254.0;

// Width factor array for extremities (shared pool for head/tail)
const float EXTREMITY_WIDTH_FACTORS[`).concat(n.length,"] = float[](").concat(c,`);

// All path functions
`).concat(Da(r),`

// Path selector functions
`).concat(Ca(r),`

// Node-data fetch helper (geometry texel of the two-texel node stride)
`).concat(mt,`
`).concat(g?Ad:"",`
// Per-edge clamp from the frame-pass (tStart, tEnd, straightenFactor, pathLength)
`).concat(nn,`

void main() {
  // Fetch edge data from edge texture (2 texels per edge)
  // Texel 0: sourceNodeIndex, targetNodeIndex, thickness, reserved
  // Texel 1: headLengthRatio, tailLengthRatio, pathId, (headId << 4) | tailId
  int edgeIdx = int(a_edgeIndex);

  // Hidden edges are flagged with a negative row by EdgeProgram.process(). Push
  // the whole primitive outside the clip volume: every vertex lands at the same
  // out-of-range position, so it is fully clipped and rasterizes nothing —
  // neither to the frame buffer nor to the picking buffer.
  if (edgeIdx < 0) {
    gl_Position = vec4(2.0, 0.0, 0.0, 1.0);
    v_color = vec4(0.0);
    v_id = vec4(0.0);
    return;
  }

  int texel0Idx = edgeIdx * 2;
  int texel1Idx = edgeIdx * 2 + 1;
  ivec2 edgeTexCoord0 = ivec2(texel0Idx % u_edgeDataTextureWidth, texel0Idx / u_edgeDataTextureWidth);
  ivec2 edgeTexCoord1 = ivec2(texel1Idx % u_edgeDataTextureWidth, texel1Idx / u_edgeDataTextureWidth);
  vec4 edgeData0 = texelFetch(u_edgeDataTexture, edgeTexCoord0, 0);
  vec4 edgeData1 = texelFetch(u_edgeDataTexture, edgeTexCoord1, 0);

  // Unpack edge data
  int srcIdx = int(edgeData0.x);
  int tgtIdx = int(edgeData0.y);
  float a_thickness = edgeData0.z;
  // edgeData0.w is now reserved (curvature moved to path attribute texture)
  float a_headLengthRatio = edgeData1.x;
  float a_tailLengthRatio = edgeData1.y;
  int pathId = int(edgeData1.z);
  int extremityPacked = int(edgeData1.w);
  int headId = extremityPacked >> 4;
  int tailId = extremityPacked & 15;

  // Fetch path/layer attributes from edge attribute texture
`).concat(i.fetchCode,`

  // Assign path/layer attribute varyings
`).concat(i.varyingAssignments,`

  // Fetch source and target node geometry (texel 0 of the two-texel node stride)
  vec4 srcNodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, srcIdx);
  vec4 tgtNodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, tgtIdx);

  vec2 a_source = srcNodeData.xy;
  vec2 a_target = tgtNodeData.xy;
`).concat(p?`
  // Assign node size varyings early (path functions like loops need them during clamping)
  v_sourceNodeSize = srcNodeData.z;
  v_targetNodeSize = tgtNodeData.z;`:"",`
`).concat(g?`
  v_sourceColor = readNodeColor(u_nodeDataTexture, u_nodeDataTextureWidth, srcIdx);
  v_targetColor = readNodeColor(u_nodeDataTexture, u_nodeDataTextureWidth, tgtIdx);`:"",`

  // Convert thickness to WebGL units
  float minThickness = u_minEdgeThickness;
  float pixelsThickness = max(a_thickness, minThickness * u_sizeRatio);
  float webGLThickness = pixelsThickness * u_correctionRatio / u_sizeRatio;

  // Extremity parameters from ID lookups (shared pool)
  float headLengthRatio = a_headLengthRatio;
  float tailLengthRatio = a_tailLengthRatio;
  float headWidthFactor = EXTREMITY_WIDTH_FACTORS[headId];
  float tailWidthFactor = EXTREMITY_WIDTH_FACTORS[tailId];
  float minBodyLengthRatio = `).concat(Le(h),`;

  // Per-edge values from the frame-pass texture (read by edge index).
  // tStart/tEnd are the ungated boundary clamps: re-apply the body's extremity
  // gating here (no extremity → body runs to the node center, 0/1).
  vec4 frameClamp = readFrameTexel(u_edgeFrameTexture, u_edgeFrameTextureWidth, edgeIdx);
  float tStart           = a_tailLengthRatio > 0.0 ? frameClamp.x : 0.0;
  float tEnd             = a_headLengthRatio > 0.0 ? frameClamp.y : 1.0;
  float straightenFactor = frameClamp.z;
  float pathLength       = frameClamp.w;

  // Anti-aliasing width (~1 pixel, normalized by thickness)
  float antialiasingWidth = u_correctionRatio / webGLThickness;

  float visibleLength = pathLength * (tEnd - tStart);

  // Compute extremity lengths in world units
  float headLength = headLengthRatio * webGLThickness;
  float tailLength = tailLengthRatio * webGLThickness;
  float minBodyLength = minBodyLengthRatio * webGLThickness;

  // Handle short edges: scale down extremities if needed
  float totalNeededLength = headLength + tailLength + minBodyLength;
  float extremityScale = 1.0;
  if (totalNeededLength > visibleLength && totalNeededLength > 0.0001) {
    extremityScale = visibleLength / totalNeededLength;
    headLength *= extremityScale;
    tailLength *= extremityScale;
  }

  // Convert lengths to t-values
  float headLengthT = pathLength > 0.0001 ? headLength / pathLength : 0.0;
  float tailLengthT = pathLength > 0.0001 ? tailLength / pathLength : 0.0;

  // Zone boundaries in t-space
  float tTailEnd = tStart + tailLengthT;
  float tHeadStart = tEnd - headLengthT;

  // Ensure body has non-negative length
  if (tTailEnd > tHeadStart) {
    float mid = (tStart + tEnd) * 0.5;
    tTailEnd = mid;
    tHeadStart = mid;
  }

  // Convert to webGL units for geometry expansion
  float aaWidthWebGL = antialiasingWidth * webGLThickness;

  // Extra geometry width for picking padding (0 in visual mode)
  #ifdef PICKING_MODE
    float pickingPaddingWebGL = u_pickingPadding * u_correctionRatio;
  #else
    float pickingPaddingWebGL = 0.0;
  #endif

  // Straight-line direction and normal (for blending when straightenFactor > 0)
  vec2 straightDir = length(a_target - a_source) > 0.0001
    ? normalize(a_target - a_source) : vec2(1.0, 0.0);
  vec2 straightNormal = vec2(-straightDir.y, straightDir.x);

  // Zone-based vertex processing using path selectors
  vec2 position;
  vec2 normal;
  float t;
  float zone = a_zone;
  float zoneT = a_zoneT;
  float side = a_side;

  // Scaled extremity width factors (geometry must be at least as wide as body)
  float scaledTailWidth = max(tailWidthFactor * extremityScale, 1.0);
  float scaledHeadWidth = max(headWidthFactor * extremityScale, 1.0);

  if (zone < 0.5) {
    // TAIL ZONE: rectangular quad with scaled width
    vec2 tang = queryPathTangent(pathId, tTailEnd, a_source, a_target);
    normal = vec2(-tang.y, tang.x);
    vec2 centerPos = mix(queryPathPosition(pathId, tStart, a_source, a_target),
                         queryPathPosition(pathId, tTailEnd, a_source, a_target), zoneT);
    float halfWidth = webGLThickness * scaledTailWidth * 0.5 + aaWidthWebGL + pickingPaddingWebGL;
    position = centerPos + normal * side * halfWidth;
    t = mix(tStart, tTailEnd, zoneT);

  } else if (zone < 1.5) {
    // BODY ZONE: follows path curvature with width = 1.0
    t = mix(tTailEnd, tHeadStart, zoneT);
    normal = queryPathNormal(pathId, t, a_source, a_target);
    float halfWidth = webGLThickness * 0.5 + aaWidthWebGL + pickingPaddingWebGL;
    position = queryPathPosition(pathId, t, a_source, a_target) + normal * side * halfWidth;

  } else {
    // HEAD ZONE: rectangular quad with scaled width
    vec2 tang = queryPathTangent(pathId, tHeadStart, a_source, a_target);
    normal = vec2(-tang.y, tang.x);
    vec2 centerPos = mix(queryPathPosition(pathId, tHeadStart, a_source, a_target),
                         queryPathPosition(pathId, tEnd, a_source, a_target), zoneT);
    float halfWidth = webGLThickness * scaledHeadWidth * 0.5 + aaWidthWebGL + pickingPaddingWebGL;
    position = centerPos + normal * side * halfWidth;
    t = mix(tHeadStart, tEnd, zoneT);
  }

  // Blend toward straight line based on path twist in extremity zones
  if (straightenFactor > 0.001) {
    float zoneWidth = zone < 0.5 ? webGLThickness * scaledTailWidth * 0.5 + aaWidthWebGL + pickingPaddingWebGL :
                      zone < 1.5 ? webGLThickness * 0.5 + aaWidthWebGL + pickingPaddingWebGL :
                      webGLThickness * scaledHeadWidth * 0.5 + aaWidthWebGL + pickingPaddingWebGL;
    vec2 straightPos = mix(a_source, a_target, t) + straightNormal * side * zoneWidth;
    position = mix(position, straightPos, straightenFactor);
  }

  gl_Position = vec4((u_matrix * vec3(position, 1.0)).xy, 0.0, 1.0);

  // Pass varyings to fragment shader
  v_color = a_color;
  v_color.a *= bias;
  v_opacity = a_opacity;
  v_id = a_id;
  v_thickness = webGLThickness;
  v_t = t;
  v_tStart = tStart;
  v_tEnd = tEnd;
  v_side = side;
  v_antialiasingWidth = antialiasingWidth;
  v_source = a_source;
  v_target = a_target;
  v_edgeLength = pathLength;

  // Zone varyings
  v_zone = zone;
  v_zoneT = zoneT;
  v_headLengthRatio = headLengthRatio * extremityScale;
  v_tailLengthRatio = tailLengthRatio * extremityScale;
  // Scale extremity width proportionally with length when crushed
  v_headWidthRatio = headWidthFactor * extremityScale;
  v_tailWidthRatio = tailWidthFactor * extremityScale;

  // Multi-path varyings
  v_pathId = pathId;
  v_headId = headId;
  v_tailId = tailId;
}
`);return b}function xc(r,n,t,e){var a=et([].concat(ce(r),ce(t))),i=Rn(a),s=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding"]),o=new Set,l=[],u=function(y){!s.has(y.name)&&!o.has(y.name)&&(o.add(y.name),l.push("uniform ".concat(y.type," ").concat(y.name,";")))};r.forEach(function(f){return f.uniforms.forEach(u)}),n.forEach(function(f){return f.uniforms.forEach(u)}),t.forEach(function(f){return f.uniforms.forEach(u)});var d=n.map(function(f){var y;return Le((y=f.baseRatio)!==null&&y!==void 0?y:.5)}).join(", "),c=function(y){var x,v;return n.length>1?"EXTREMITY_BASE_RATIOS[".concat(y,"]"):Le((x=(v=n[0])===null||v===void 0?void 0:v.baseRatio)!==null&&x!==void 0?x:.5)},h=n.some(function(f){return xt(f.length)?!0:f.length>0}),g=t.some(function(f){return f.needsNodeColors}),p=r.some(function(f){return f.needsNodeSize}),b=t.map(function(f,y){return"  // Layer ".concat(y+1,": ").concat(f.name,`
  color = blendOver(color, layer_`).concat(f.name,"(context));")}).join(`

`),m=`#version 300 es
precision highp float;

// Standard varyings
in vec4 v_color;
in float v_opacity;
in vec4 v_id;
in float v_thickness;       // Edge body thickness
in float v_t;
in float v_tStart;
in float v_tEnd;
in float v_side;
in float v_antialiasingWidth;  // Anti-aliasing width (normalized: u_correctionRatio / thickness)
in vec2 v_source;
in vec2 v_target;
in float v_edgeLength;
`.concat(p?`
in float v_sourceNodeSize;   // Source node size (mirrored in labels/generator.ts as plain float)
in float v_targetNodeSize;   // Target node size (mirrored in labels/generator.ts as plain float)`:"",`
`).concat(g?`
in vec4 v_sourceColor;
in vec4 v_targetColor;`:"",`
// Zone varyings
in float v_zone;            // 0=tail, 1=body, 2=head
in float v_zoneT;           // Position within zone [0,1]
in float v_headLengthRatio; // Head length as ratio of thickness (scaled for short edges)
in float v_tailLengthRatio; // Tail length as ratio of thickness (scaled for short edges)
in float v_headWidthRatio;  // Head width factor
in float v_tailWidthRatio;  // Tail width factor

// Multi-path/extremity varyings
flat in int v_pathId;
flat in int v_headId;
flat in int v_tailId;

// Path/layer attribute varyings (from vertex shader texture fetch)
`).concat(i.fragmentVaryingDeclarations,`

// Standard uniforms (needed by some path types)
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
#ifdef PICKING_MODE
uniform float u_pickingPadding;
#endif

// Custom uniforms
`).concat(l.join(`
`),`

// Fragment output (single target - picking handled via separate pass)
out vec4 fragColor;

`).concat(n.length>1?`// Base ratio array for extremities (shared pool for head/tail)
const float EXTREMITY_BASE_RATIOS[`.concat(n.length,"] = float[](").concat(d,");"):"",`

// EdgeContext struct
struct EdgeContext {
  float t;                   // Position along path [0, 1]
  float sdf;                 // Signed distance from centerline
  vec2 position;             // World position
  vec2 tangent;              // Path tangent
  vec2 normal;               // Path normal
  float thickness;           // Edge thickness
  float aaWidth;             // Anti-aliasing width
  float edgeLength;          // Total path length
  float tStart;              // Clamped start t
  float tEnd;                // Clamped end t
  float distanceFromSource;  // Arc distance from source
  float distanceToTarget;    // Arc distance to target
};

EdgeContext context;

// Alpha "over" compositing for layer blending
vec4 blendOver(vec4 bg, vec4 fg) {
  float a = fg.a;
  return vec4(mix(bg.rgb, fg.rgb, a), bg.a + a * (1.0 - bg.a));
}

// All path functions
`).concat(Da(r),`

// Path selector functions
`).concat(Ca(r),`

// All extremity functions
`).concat(hc(n),`

// Extremity SDF selector (shared pool for head/tail)
`).concat(pc(n),`

// Layer functions
`).concat(t.map(function(f){return f.glsl}).join(`

`),`

// Helper: Compute arc length using path selector
float computeArcLengthMulti(int pathId, float t0, float t1, vec2 source, vec2 target, int samples) {
  float arcLen = 0.0;
  vec2 prev = queryPathPosition(pathId, t0, source, target);
  for (int i = 1; i <= samples; i++) {
    float t = t0 + (t1 - t0) * float(i) / float(samples);
    vec2 curr = queryPathPosition(pathId, t, source, target);
    arcLen += length(curr - prev);
    prev = curr;
  }
  return arcLen;
}

void main() {
  // Compute normalized t within visible edge (0 = start, 1 = end)
  float tNorm = (v_t - v_tStart) / max(v_tEnd - v_tStart, 0.0001);

  // Edge body half-thickness
  float halfThickness = v_thickness * 0.5;

  // Convert normalized AA width to webGL units (~1 pixel)
  float aaWidthWebGL = v_antialiasingWidth * v_thickness;

  // Distance from centerline based on v_side interpolation
  float zoneWidthFactor = v_zone < 0.5 ? v_tailWidthRatio :
                          v_zone < 1.5 ? 1.0 :
                          v_headWidthRatio;
  // In PICKING_MODE, inflate halfGeometryWidth to match the inflated vertex geometry
  #ifdef PICKING_MODE
    float halfGeometryWidth = halfThickness * zoneWidthFactor + aaWidthWebGL + u_pickingPadding * aaWidthWebGL;
  #else
    float halfGeometryWidth = halfThickness * zoneWidthFactor + aaWidthWebGL;
  #endif
  float distFromCenter = abs(v_side) * halfGeometryWidth;

  // Populate EdgeContext (for layer functions)
  context.t = tNorm;
  context.sdf = distFromCenter - halfThickness;
  context.position = queryPathPosition(v_pathId, v_t, v_source, v_target);
  context.tangent = queryPathTangent(v_pathId, v_t, v_source, v_target);
  context.normal = vec2(-context.tangent.y, context.tangent.x);
  context.thickness = v_thickness;
  context.aaWidth = aaWidthWebGL;
  context.edgeLength = v_edgeLength;
  context.tStart = v_tStart;
  context.tEnd = v_tEnd;

  // Compute arc distances
  float visibleLength = v_edgeLength * (v_tEnd - v_tStart);
  float pathT = v_t;
  float pathTNorm = tNorm;
`).concat(r.every(function(f){return f.linearParameterization})?`  // All paths have linear parameterization: t maps directly to arc distance
  context.distanceFromSource = pathTNorm * visibleLength;
  context.distanceToTarget = (1.0 - pathTNorm) * visibleLength;`:r.every(function(f){return!f.linearParameterization})?`  // No paths have linear parameterization: use numerical integration
  context.distanceFromSource = computeArcLengthMulti(v_pathId, v_tStart, pathT, v_source, v_target, 16);
  context.distanceToTarget = computeArcLengthMulti(v_pathId, pathT, v_tEnd, v_source, v_target, 16);`:`  // Mixed parameterization: use analytical for linear paths, numerical for others
  if (`.concat(r.filter(function(f){return f.linearParameterization}).map(function(f){return"v_pathId == ".concat(r.indexOf(f))}).join(" || "),`) {
    context.distanceFromSource = pathTNorm * visibleLength;
    context.distanceToTarget = (1.0 - pathTNorm) * visibleLength;
  } else {
    context.distanceFromSource = computeArcLengthMulti(v_pathId, v_tStart, pathT, v_source, v_target, 16);
    context.distanceToTarget = computeArcLengthMulti(v_pathId, pathT, v_tEnd, v_source, v_target, 16);
  }`),`

  // Compute SDF based on zone using extremity selector (shared pool)
  float bodySDF = distFromCenter - halfThickness;
  float finalSDF;

`).concat(h?`  // Base ratios, from baseRatioLookup
  float headBaseRatio = `.concat(c("v_headId"),`;
  float tailBaseRatio = `).concat(c("v_tailId"),`;

  if (v_zone < 0.5) {
    // TAIL ZONE: v_zoneT goes 0 (tip) to 1 (base)
    vec2 uv = vec2((1.0 - v_zoneT) * v_tailLengthRatio, v_side * v_tailWidthRatio * 0.5);
    float tailSDF = queryExtremitySDF(v_tailId, uv, v_tailLengthRatio, v_tailWidthRatio) * v_thickness;

    // Apply union only near base (v_zoneT > 1 - baseRatio)
    if (v_zoneT > 1.0 - tailBaseRatio) {
      finalSDF = min(tailSDF, bodySDF);
    } else {
      finalSDF = tailSDF;
    }
  } else if (v_zone < 1.5) {
    // BODY ZONE: distance from centerline
    finalSDF = bodySDF;
  } else {
    // HEAD ZONE: v_zoneT goes 0 (base) to 1 (tip)
    vec2 uv = vec2(v_zoneT * v_headLengthRatio, v_side * v_headWidthRatio * 0.5);
    float headSDF = queryExtremitySDF(v_headId, uv, v_headLengthRatio, v_headWidthRatio) * v_thickness;

    // Apply union only near base (v_zoneT < baseRatio)
    if (v_zoneT < headBaseRatio) {
      finalSDF = min(headSDF, bodySDF);
    } else {
      finalSDF = headSDF;
    }
  }`):`  // No extremity draws tail/head geometry, so every vertex is body zone.
  finalSDF = bodySDF;`,`

  #ifdef PICKING_MODE
    // Picking pass: output edge ID for pixels within the picking area
    if (finalSDF > u_pickingPadding * aaWidthWebGL) discard;
    fragColor = v_id;
  #else
`).concat(e?`    // Visual pass: anti-aliased edge with layers, edge opacity applied once
    float alpha = smoothstep(aaWidthWebGL, -aaWidthWebGL, finalSDF) * v_opacity;`:`    // Visual pass: hard-edged (no anti-aliasing gradient) edge with layers, edge opacity applied once
    float alpha = (finalSDF < 0.0 ? 1.0 : 0.0) * v_opacity;`,`
    if (alpha < 0.01) discard;

    // Apply layers sequentially with "over" compositing
    vec4 color = vec4(0.0);

`).concat(b,`

    // Mix with transparent to fade both color AND alpha (pre-multiplied alpha for correct blending)
    fragColor = mix(vec4(0.0), color, alpha);
  #endif
}
`);return m}function _c(r,n,t){var e=xt(n.length)?!0:n.length>0,a=xt(t.length)?!0:t.length>0;if(r.generateConstantData){var i=r.generateConstantData();return{data:i.data,attributes:i.attributes,verticesPerEdge:i.verticesPerEdge}}return bc(r.segments,e,a)}function yi(r){var n,t=us(r),e=t.paths,a=t.extremities,i=t.layers,s=(n=r.antialias)!==null&&n!==void 0?n:!0,o=new Map,l=new Map,u=new Map,d=V(e),c;try{for(d.s();!(c=d.n()).done;){var h=c.value,g=V(a),p;try{for(g.s();!(p=g.n()).done;){var b=p.value,m=V(a),f;try{for(m.s();!(f=m.n()).done;){var y=f.value,x="".concat(h.name,":").concat(b.name,":").concat(y.name),v=_c(h,b,y);o.set(x,v.verticesPerEdge),l.set(x,v.data);var _=V(v.attributes),T;try{for(_.s();!(T=_.n()).done;){var w=T.value;u.has(w.name)||u.set(w.name,w)}}catch(q){_.e(q)}finally{_.f()}}}catch(q){m.e(q)}finally{m.f()}}}catch(q){g.e(q)}finally{g.f()}}}catch(q){d.e(q)}finally{d.f()}var E=Array.from(u.values()),C={};E.forEach(function(q,Z){C[q.name]=Z});var R=0,G="",D=V(o),S;try{for(D.s();!(S=D.n()).done;){var N=we(S.value,2),z=N[0],L=N[1];L>R&&(R=L,G=z)}}catch(q){D.e(q)}finally{D.f()}var A=l.get(G)||[],F=G.split(":"),P=we(F,1),M=P[0],$=e.find(function(q){return q.name===M}),j=[];$!=null&&$.generateConstantData?j=$.generateConstantData().attributes:j=[{name:"a_zone"},{name:"a_zoneT"},{name:"a_side"}];var O=A.map(function(q){var Z=new Array(E.length).fill(0);return j.forEach(function(U,ie){var oe=C[U.name];oe!==void 0&&ie<q.length&&(Z[oe]=q[ie])}),Z});return{vertexShader:yc(e,a,i,E),fragmentShader:xc(e,a,i,s),uniforms:cc(e,a,i),attributes:Tc(),verticesPerEdge:R,constantData:O,constantAttributes:E,vertexCountsPerCombination:o,constantDataPerCombination:l}}function Tc(r,n,t){return[{name:"a_edgeIndex",size:1,type:xn},{name:"a_color",size:4,type:mi,normalized:!0},{name:"a_id",size:4,type:mi,normalized:!0},{name:"a_opacity",size:1,type:xn}]}var Sc=`#version 300 es
precision highp float;

in vec4 v_clamp;

// RGBA32F target: stores (tStart, tEnd, straightenFactor, pathLength).
out vec4 fragColor;

void main() {
  fragColor = v_clamp;
}
`,Ec=(function(){function r(n,t){ye(this,r),I(this,"uniformLocations",{});var e=t.paths,a=t.extremities,i=t.layers,s=t.nodeShapes,o=t.nodeLayers;this.gl=n,this.hasAttributeData=et([].concat(ce(e),ce(i))).floatsPerItem>0,this.hasNodeAttributeData=Object.keys(rn(s,o).offsets).length>0,this.vertexShader=xa(n,mc(e,a,i,s,o)),this.fragmentShader=_a(n,Sc),this.program=Ta(n,[this.vertexShader,this.fragmentShader]);var l=new Set;this.customUniforms=[];for(var u=0,d=[].concat(ce(e),ce(a));u<d.length;u++){var c=d[u],h=V(c.uniforms),g;try{for(h.s();!(g=h.n()).done;){var p=g.value;l.has(p.name)||(l.add(p.name),this.customUniforms.push(p))}}catch(x){h.e(x)}finally{h.f()}}var b=["u_sizeRatio","u_correctionRatio","u_cameraAngle","u_minEdgeThickness","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode","u_frameTextureWidth","u_frameTextureHeight"].concat(ce(this.customUniforms.map(function(x){return x.name}))),m=V(b),f;try{for(m.s();!(f=m.n()).done;){var y=f.value;this.uniformLocations[y]=n.getUniformLocation(this.program,y)}}catch(x){m.e(x)}finally{m.f()}this.vao=n.createVertexArray()}return xe(r,[{key:"run",value:function(t,e,a,i,s){if(a!==0){var o=this.gl,l=this.uniformLocations;o.useProgram(this.program),o.bindVertexArray(this.vao),l.u_sizeRatio&&o.uniform1f(l.u_sizeRatio,t.sizeRatio),l.u_correctionRatio&&o.uniform1f(l.u_correctionRatio,t.correctionRatio),l.u_cameraAngle&&o.uniform1f(l.u_cameraAngle,t.cameraAngle),l.u_minEdgeThickness&&o.uniform1f(l.u_minEdgeThickness,t.minEdgeThickness),l.u_nodeDataTexture&&o.uniform1i(l.u_nodeDataTexture,t.nodeDataTextureUnit),l.u_nodeDataTextureWidth&&o.uniform1i(l.u_nodeDataTextureWidth,t.nodeDataTextureWidth),l.u_edgeDataTexture&&o.uniform1i(l.u_edgeDataTexture,t.edgeDataTextureUnit),l.u_edgeDataTextureWidth&&o.uniform1i(l.u_edgeDataTextureWidth,t.edgeDataTextureWidth),l.u_frameTextureWidth&&o.uniform1f(l.u_frameTextureWidth,e.getTextureWidth()),l.u_frameTextureHeight&&o.uniform1f(l.u_frameTextureHeight,e.getTextureHeight()),this.hasAttributeData&&i&&(i.bind(Tt),l.u_edgeAttributeTexture&&o.uniform1i(l.u_edgeAttributeTexture,Tt),l.u_edgeAttributeTextureWidth&&o.uniform1i(l.u_edgeAttributeTextureWidth,i.getTextureWidth()),l.u_edgeAttributeTexelsPerEdge&&o.uniform1i(l.u_edgeAttributeTexelsPerEdge,i.getTexelsPerItem())),this.hasNodeAttributeData&&s&&(s.bind(_t),l.u_layerAttributeTexture&&o.uniform1i(l.u_layerAttributeTexture,_t),l.u_layerAttributeTextureWidth&&o.uniform1i(l.u_layerAttributeTextureWidth,s.getTextureWidth()),l.u_layerAttributeTexelsPerNode&&o.uniform1i(l.u_layerAttributeTexelsPerNode,s.getTexelsPerItem()));var u=V(this.customUniforms),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;Aa(o,this.uniformLocations[c.name],c)}}catch(h){u.e(h)}finally{u.f()}e.bindAsRenderTarget(),o.disable(o.BLEND),o.disable(o.DEPTH_TEST),o.drawArrays(o.POINTS,0,a),o.bindFramebuffer(o.FRAMEBUFFER,null),o.bindVertexArray(null)}}},{key:"kill",value:function(){var t=this.gl;t.deleteProgram(this.program),t.deleteShader(this.vertexShader),t.deleteShader(this.fragmentShader),t.deleteVertexArray(this.vao)}}])})();function fn(r,n,t,e,a,i){if(r.length===1)return"".concat(e," ").concat(n,"(int pathId, ").concat(a,`) {
  return path_`).concat(r[0].name,"_").concat(t,"(").concat(i,`);
}`);var s=r.map(function(o,l){return"    case ".concat(l,": return path_").concat(o.name,"_").concat(t,"(").concat(i,");")}).join(`
`);return"".concat(e," ").concat(n,"(int pathId, ").concat(a,`) {
  switch (pathId) {
`).concat(s,`
    default: return path_`).concat(r[0].name,"_").concat(t,"(").concat(i,`);
  }
}`)}var wc=`
vec3 computeEdgeLabelBodyBounds(
  float tStart, float tEnd, float pathLength,
  float webGLThickness, float headLengthRatio, float tailLengthRatio
) {
  float visibleLength = pathLength * (tEnd - tStart);

  float headLength = headLengthRatio * webGLThickness;
  float tailLength = tailLengthRatio * webGLThickness;
  float totalNeededLength = headLength + tailLength;
  if (totalNeededLength > visibleLength && totalNeededLength > 0.0001) {
    float extremityScale = visibleLength / totalNeededLength;
    headLength *= extremityScale;
    tailLength *= extremityScale;
  }

  float bodyStartDist = tStart * pathLength + tailLength;
  float bodyEndDist = tEnd * pathLength - headLength;
  return vec3(bodyStartDist, bodyEndDist, max(bodyEndDist - bodyStartDist, 0.0));
}
`;function Ac(r,n){var t=Le(r),e=Le(n);return`
float computeEdgeLabelAlpha(float bodyLength, float textWidthWebGL) {
  float ratio = textWidthWebGL > 0.0001 ? min(bodyLength / textWidthWebGL, 1.0) : 1.0;
  if (ratio < `.concat(t,`) return 0.0;
  if (ratio < `).concat(e,") return (ratio - ").concat(t,") / (").concat(e," - ").concat(t,`);
  return 1.0;
}
`)}var Rc=`
float computeEdgeLabelScreenDir(int pathId, float t, vec2 source, vec2 target, mat3 matrix) {
  vec2 tangent = queryPathTangent(pathId, t, source, target);
  return (matrix * vec3(tangent, 0.0)).x < 0.0 ? -1.0 : 1.0;
}
`,Dc=`
float computeEdgeLabelPerpOffset(
  float positionMode,
  float halfThickness, float marginWebGL, float halfTextHeight,
  float readingSign, float screenDir
) {
  float magnitude = halfThickness + marginWebGL + halfTextHeight;
  if (positionMode == 1.0) return magnitude * readingSign;
  if (positionMode == 2.0) return -magnitude * readingSign;
  if (positionMode == 3.0) return magnitude * screenDir;
  return 0.0;
}
`;function cs(r){var n=r.paths,t=r.minVisibilityThreshold,e=r.fullVisibilityThreshold,a=n.some(function(o){return o.hasSharpCorners}),i=n.map(function(o){return"// --- Path: ".concat(o.name,` ---
`).concat(o.glsl,`

// Tangent/normal functions: analytical if provided, otherwise numerical
`).concat(o.analyticalTangentGlsl||ss(o.name),`

// Auto-generated fallbacks for any missing path functions
`).concat(ls(o.name,o.glsl),`

// Corner skip helpers (for paths with sharp corners like step/taxi)
`).concat(o.cornerSkipGlsl||"",`
`)}).join(`
`),s=a?`// Corner function selectors (only some paths have sharp corners)
vec2 queryGetCornerTs(int pathId, vec2 source, vec2 target) {
  switch (pathId) {
`.concat(n.map(function(o,l){return o.hasSharpCorners?"    case ".concat(l,": return path_").concat(o.name,"_getCornerTs(source, target);"):"    case ".concat(l,": return vec2(-1.0, -1.0); // No corners for ").concat(o.name)}).join(`
`),`
    default: return vec2(-1.0, -1.0);
  }
}

vec2 queryGetCornerConcavity(int pathId, vec2 source, vec2 target, float perpOffset) {
  switch (pathId) {
`).concat(n.map(function(o,l){return o.hasSharpCorners?"    case ".concat(l,": return path_").concat(o.name,"_getCornerConcavity(source, target, perpOffset);"):"    case ".concat(l,": return vec2(0.0, 0.0); // No corners for ").concat(o.name)}).join(`
`),`
    default: return vec2(0.0, 0.0);
  }
}`):"";return`
// ============================================================================
// Node data fetch (geometry texel) and per-edge clamp fetch (edge-frame texture)
// ============================================================================

`.concat(mt,`
`).concat(nn,`

// ============================================================================
// Path Functions (one block per path)
// ============================================================================

`).concat(i,`

// ============================================================================
// Path Query Selectors (dispatch by pathId)
// ============================================================================

`).concat(fn(n,"queryPathPosition","position","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(fn(n,"queryPathTangent","tangent","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(fn(n,"queryPathNormal","normal","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(fn(n,"queryPathLength","length","float","vec2 source, vec2 target","source, target"),`

`).concat(fn(n,"queryPathTAtDistance","t_at_distance","float","float dist, vec2 source, vec2 target","dist, source, target"),`

`).concat(s,`

// ============================================================================
// Shared helpers (body bounds, alpha ramp, screen direction, perpendicular offset)
// ============================================================================

`).concat(wc,`
`).concat(Ac(t,e),`
`).concat(Rc,`
`).concat(Dc,`
`)}var Cc=ct.fontSize,kc=new Map,hs=24,xi=(hs+1)*2;function Lc(r){var n=r.paths,t=r.fontSizeMode,e=r.headLengthRatio,a=r.tailLengthRatio,i=r.minVisibilityThreshold,s=r.fullVisibilityThreshold,o=r.keepUpright,l=t==="scaled",u=tn(),d=et([].concat(ce(n),[u])),c=Rn(d),h=`#version 300 es

// Per-instance attributes
in float a_edgeIndex;
in float a_edgeAttrIndex;
in float a_baseFontSize;
in float a_totalTextWidth;
in float a_positionMode;
in float a_margin;
in float a_padding;
in vec4 a_color;
in vec4 a_id;

// Per-vertex (constant) attribute: strip vertex index
in float a_vertexIndex;

uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_pixelRatio;
uniform float u_cameraAngle;
uniform vec2 u_resolution;
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_edgeDataTexture;
uniform int u_edgeDataTextureWidth;
uniform sampler2D u_edgeFrameTexture; // Per-edge clamp (tStart, tEnd, straightenFactor, pathLength)
uniform int u_edgeFrameTextureWidth;
`.concat(l?"uniform float u_zoomSizeRatio;":"",`

`).concat(c.uniformDeclarations,`

out vec4 v_color;
out vec4 v_id;
out float v_alphaModifier;

const float ATLAS_FONT_SIZE = `).concat(Le(Cc),`;
const float HEAD_RATIO = `).concat(Le(e),`;
const float TAIL_RATIO = `).concat(Le(a),`;
const int RIBBON_SEGMENTS = `).concat(hs,`;

// Path attribute varyings (declared as plain locals since this shader has no FS inputs for them)
`).concat(c.vertexVaryingDeclarations.replace(/out /g,""),`

// Node size variables used by some path functions (self-loops, etc.)
float v_sourceNodeSize;
float v_targetNodeSize;

// Shared preamble: shape SDFs, path functions + selectors, clamp, helpers.
`).concat(cs({paths:n,minVisibilityThreshold:i,fullVisibilityThreshold:s}),`

void main() {
  int vIdx = int(a_vertexIndex);
  int pairIdx = vIdx / 2;
  int side = vIdx - pairIdx * 2; // 0 = left/bottom, 1 = right/top

  // --- Fetch edge data (2 texels per edge) ---
  int edgeIdx = int(a_edgeIndex);
  int texel0Idx = edgeIdx * 2;
  int texel1Idx = edgeIdx * 2 + 1;
  ivec2 e0 = ivec2(texel0Idx % u_edgeDataTextureWidth, texel0Idx / u_edgeDataTextureWidth);
  ivec2 e1 = ivec2(texel1Idx % u_edgeDataTextureWidth, texel1Idx / u_edgeDataTextureWidth);
  vec4 edgeData0 = texelFetch(u_edgeDataTexture, e0, 0);
  vec4 edgeData1 = texelFetch(u_edgeDataTexture, e1, 0);

  int srcIdx = int(edgeData0.x);
  int tgtIdx = int(edgeData0.y);
  float thickness = edgeData0.z;
  int pathId = int(edgeData1.z);

  // --- Fetch path attributes (curvature, etc.) ---
  {
    int edgeIdx = int(a_edgeAttrIndex);
`).concat(c.fetchCode,`
`).concat(c.varyingAssignments,`
  }

  // --- Fetch node data: geometry (texel 0) + rotation flags (texel 1) ---
  vec4 srcN = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, srcIdx);
  vec4 tgtN = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, tgtIdx);

  vec2 source = srcN.xy;
  vec2 target = tgtN.xy;
  float sourceSize = srcN.z;
  float targetSize = tgtN.z;
  v_sourceNodeSize = sourceSize;
  v_targetNodeSize = targetSize;

  // --- Pixel-to-graph conversion (fixed font mode) ---
  float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
  float pixelToGraph = 2.0 / (matrixScaleX * u_resolution.x);

  float webGLThickness = thickness * u_correctionRatio / u_sizeRatio;

  // --- Body bounds (shared with edge label shader) ---
  vec4 edgeClamp = readFrameTexel(u_edgeFrameTexture, u_edgeFrameTextureWidth, edgeIdx);
  vec3 bodyBounds = computeEdgeLabelBodyBounds(
    edgeClamp.x, edgeClamp.y, edgeClamp.w,
    webGLThickness, HEAD_RATIO, TAIL_RATIO
  );
  float bodyStartDist = bodyBounds.x;
  float bodyEndDist = bodyBounds.y;
  float bodyLength = bodyBounds.z;

  // --- Text dimensions ---
  float baseFontSize = a_baseFontSize;
  `).concat(l?`float fontScale = baseFontSize / ATLAS_FONT_SIZE * u_zoomSizeRatio;
  float textWidthWebGL = a_totalTextWidth * fontScale * u_correctionRatio / u_sizeRatio;
  float halfTextHeight = baseFontSize * 0.35 * u_zoomSizeRatio * u_correctionRatio / u_sizeRatio;
  float marginWebGL = a_margin * u_zoomSizeRatio * u_correctionRatio / u_sizeRatio;`:`float fontScale = baseFontSize / ATLAS_FONT_SIZE;
  float textWidthWebGL = a_totalTextWidth * fontScale * pixelToGraph;
  float halfTextHeight = baseFontSize * 0.35 * pixelToGraph;
  float marginWebGL = a_margin * pixelToGraph;`,`
  float paddingWebGL = a_padding * pixelToGraph;

  // --- Alpha modifier (shared with edge label shader) ---
  float alphaModifier = computeEdgeLabelAlpha(bodyLength, textWidthWebGL);
  if (alphaModifier <= 0.0 || textWidthWebGL <= 0.0) {
    gl_Position = vec4(2.0, 0.0, 0.0, 1.0);
    v_color = vec4(0.0);
    v_id = vec4(0.0);
    v_alphaModifier = 0.0;
    return;
  }

  // --- Perpendicular offset (shared with edge label shader) ---
  float bodyCenterDist = (bodyStartDist + bodyEndDist) * 0.5;
  float centerT = queryPathTAtDistance(pathId, bodyCenterDist, source, target);
  float screenDir = computeEdgeLabelScreenDir(pathId, centerT, source, target, u_matrix);
  float readingSign = `).concat(o?"screenDir":"1.0",`;
  float halfThickness = webGLThickness * 0.5;
  float perpOffset = computeEdgeLabelPerpOffset(
    a_positionMode, halfThickness, marginWebGL, halfTextHeight, readingSign, screenDir
  );

  // --- Ribbon span (clipped to body) ---
  float halfTextWebGL = textWidthWebGL * 0.5;
  float labelStartDist = max(bodyCenterDist - halfTextWebGL, bodyStartDist);
  float labelEndDist = min(bodyCenterDist + halfTextWebGL, bodyEndDist);

  // Sample centerline at this pair, then apply perpendicular offset.
  // The ribbon follows the centerline path (simple & robust); for curved edges
  // this closely matches the offset path the characters sit on.
  float u = float(pairIdx) / float(RIBBON_SEGMENTS);
  float arcDist = mix(labelStartDist, labelEndDist, u);
  float t = queryPathTAtDistance(pathId, arcDist, source, target);
  vec2 pos = queryPathPosition(pathId, t, source, target);
  vec2 tan = queryPathTangent(pathId, t, source, target);
  vec2 perp = vec2(-tan.y, tan.x);

  vec2 centerPos = pos + perp * perpOffset;

  float halfRibbon = halfTextHeight + paddingWebGL;
  float sideSign = side == 0 ? -1.0 : 1.0;
  vec2 ribbonPos = centerPos + perp * (sideSign * halfRibbon);

  vec3 clipPos = u_matrix * vec3(ribbonPos, 1.0);
  gl_Position = vec4(clipPos.xy, 0.0, 1.0);

  v_color = a_color;
  v_id = a_id;
  v_alphaModifier = alphaModifier;
}
`);return h}var Pc=`#version 300 es
precision highp float;

in vec4 v_color;
in vec4 v_id;
in float v_alphaModifier;

out vec4 fragColor;

void main() {
#ifdef PICKING_MODE
  if (v_alphaModifier <= 0.0) discard;
  fragColor = v_id;
#else
  float alpha = v_color.a * v_alphaModifier;
  if (alpha <= 0.0) discard;
  fragColor = vec4(v_color.rgb * alpha, alpha);
#endif
}
`;function Ic(r,n,t,e){var a=e.shaderConfig,i=a.paths,s=a.fontSizeMode;if(i.length===0)throw new Error("createEdgeLabelBackgroundProgram: shaderConfig must declare at least one path");var o=tn(),l=et([].concat(ce(i),[o])),u=lr([].concat(ce(i),[o]),l),d=Lc(a),c=(function(h){function g(p,b,m){var f;return ye(this,g),f=Ne(this,g,[p,b,m]),I(f,"totalCount",0),I(f,"bufferCapacity",0),I(f,"edgeAttributeTexture",null),f.edgeAttributeTexture=new sr(p,l),f.packedAttributeData=new Float32Array(l.floatsPerItem),f}return Ge(g,h),xe(g,[{key:"getDefinition",value:function(){for(var b=WebGL2RenderingContext,m=b.FLOAT,f=b.UNSIGNED_BYTE,y=b.TRIANGLE_STRIP,x=[],v=0;v<xi;v++)x.push([v]);var _=["u_matrix","u_sizeRatio","u_correctionRatio","u_pixelRatio","u_cameraAngle","u_resolution","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth"];return s==="scaled"&&_.push("u_zoomSizeRatio"),l.floatsPerItem>0&&_.push("u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"),{VERTICES:xi,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:Pc,METHOD:y,UNIFORMS:_,ATTRIBUTES:[{name:"a_edgeIndex",size:1,type:m},{name:"a_edgeAttrIndex",size:1,type:m},{name:"a_baseFontSize",size:1,type:m},{name:"a_totalTextWidth",size:1,type:m},{name:"a_positionMode",size:1,type:m},{name:"a_margin",size:1,type:m},{name:"a_padding",size:1,type:m},{name:"a_color",size:4,type:f,normalized:!0},{name:"a_id",size:4,type:f,normalized:!0}],CONSTANT_ATTRIBUTES:[{name:"a_vertexIndex",size:1,type:m}],CONSTANT_DATA:x}}},{key:"processEdgeLabelBackground",value:function(b,m,f){var y=0;if(this.edgeAttributeTexture&&l.floatsPerItem>0){y=this.edgeAttributeTexture.allocate(m);var x=this.packedAttributeData;ur(u,f.edgeAttributes,x,"",kc,0),this.edgeAttributeTexture.updateAllAttributes(m,x)}var v=this.floats,_=this.ints,T=b*this.STRIDE;v[T++]=f.edgeIndex,v[T++]=y,v[T++]=f.baseFontSize,v[T++]=f.totalTextWidth,v[T++]=f.positionMode,v[T++]=f.margin,v[T++]=f.padding,v[T++]=f.color,_[T++]=f.id}},{key:"setUniforms",value:function(b,m){var f=m.gl,y=m.uniformLocations;if(f.uniformMatrix3fv(y.u_matrix,!1,b.matrix),f.uniform1f(y.u_sizeRatio,b.sizeRatio),f.uniform1f(y.u_correctionRatio,b.correctionRatio),f.uniform1f(y.u_pixelRatio,b.pixelRatio),f.uniform1f(y.u_cameraAngle,b.cameraAngle),f.uniform2f(y.u_resolution,b.width,b.height),y.u_nodeDataTexture!==void 0&&f.uniform1i(y.u_nodeDataTexture,b.nodeDataTextureUnit),y.u_nodeDataTextureWidth!==void 0&&f.uniform1i(y.u_nodeDataTextureWidth,b.nodeDataTextureWidth),y.u_edgeDataTexture!==void 0&&f.uniform1i(y.u_edgeDataTexture,b.edgeDataTextureUnit),y.u_edgeDataTextureWidth!==void 0&&f.uniform1i(y.u_edgeDataTextureWidth,b.edgeDataTextureWidth),y.u_edgeFrameTexture!==void 0&&f.uniform1i(y.u_edgeFrameTexture,b.edgeFrameTextureUnit),y.u_edgeFrameTextureWidth!==void 0&&f.uniform1i(y.u_edgeFrameTextureWidth,b.edgeFrameTextureWidth),s==="scaled"&&y.u_zoomSizeRatio!==void 0){var x=this.renderer.getSetting("zoomToSizeRatioFunction");f.uniform1f(y.u_zoomSizeRatio,1/x(b.zoomRatio))}this.edgeAttributeTexture&&l.floatsPerItem>0&&y.u_edgeAttributeTexture!==void 0&&(this.edgeAttributeTexture.bind(Tt),f.uniform1i(y.u_edgeAttributeTexture,Tt),f.uniform1i(y.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),f.uniform1i(y.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem()))}},{key:"renderProgram",value:function(b,m){this.edgeAttributeTexture&&l.floatsPerItem>0&&this.edgeAttributeTexture.upload(),Fe(g,"renderProgram",this)([b,m])}},{key:"kill",value:function(){this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),Fe(g,"kill",this)([])}},{key:"drawWebGL",value:function(b,m){var f=m.gl;this.totalCount!==0&&f.drawArraysInstanced(f.TRIANGLE_STRIP,0,this.VERTICES,this.totalCount)}},{key:"reallocate",value:function(b){this.totalCount=b,b>this.bufferCapacity&&(this.bufferCapacity=Math.max(b,Math.ceil(this.bufferCapacity*1.5)||10),Fe(g,"reallocate",this)([this.bufferCapacity]))}}])})(St);return new c(r,n,t)}function fs(r){var n,t,e,a,i,s;return{paths:r.paths,headLengthRatio:(n=r.headLengthRatio)!==null&&n!==void 0?n:0,tailLengthRatio:(t=r.tailLengthRatio)!==null&&t!==void 0?t:0,fontSizeMode:(e=r.fontSizeMode)!==null&&e!==void 0?e:"fixed",minVisibilityThreshold:(a=r.minVisibilityThreshold)!==null&&a!==void 0?a:.7,fullVisibilityThreshold:(i=r.fullVisibilityThreshold)!==null&&i!==void 0?i:.8,keepUpright:(s=r.keepUpright)!==null&&s!==void 0?s:!0}}var Fc=ct.fontSize,Nc=17/64;function Gc(r){var n=r.paths,t=r.hasBorder,e=t===void 0?!1:t,a=r.fontSizeMode,i=a===void 0?"fixed":a,s=r.minVisibilityThreshold,o=s===void 0?.5:s,l=r.fullVisibilityThreshold,u=l===void 0?.6:l,d=r.keepUpright,c=d===void 0?!0:d,h=i==="scaled",g=n.some(function(y){return y.hasSharpCorners}),p=tn(),b=et([].concat(ce(n),[p])),m=Rn(b),f=`#version 300 es

// ============================================================================
// Attributes - Per Character (Instanced)
// ============================================================================

// Edge geometry: indices for texture lookup
// Edge data (source/target node indices, thickness, head/tail ratios) is fetched from edge data texture
// Edge path attributes (curvature, etc.) are fetched from edge attribute texture
in float a_edgeIndex;       // Index into edge data texture
in float a_edgeAttrIndex;   // Index into edge attribute texture (for curvature, etc.)
in float a_baseFontSize;    // Base font size in pixels (per-label)

// Character metrics (in glyph units = atlas font size pixels)
in vec4 a_charMetrics;      // (charTextOffset, charAdvance, totalTextWidth, positionMode)
in vec4 a_charDims;         // (charSize.x, charSize.y, charOffset.x, charOffset.y)

// Atlas texture coordinates
in vec4 a_texCoords;        // (x, y, width, height) in atlas pixels

// Label parameters
in vec2 a_labelParams;      // (margin, unused)

// Appearance
in vec4 a_color;            // Character color (RGBA, normalized)
`.concat(e?"in vec4 a_borderColor;      // Border color (RGBA, normalized)":"",`

// ============================================================================
// Attributes - Per Vertex (Constant)
// ============================================================================

in vec2 a_quadCorner;       // Quad corner: (0,0), (1,0), (0,1), (1,1)

// ============================================================================
// Uniforms
// ============================================================================

uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_pixelRatio;
uniform float u_cameraAngle;    // Required by node shape SDFs
// u_sdfBufferPixels kept for ABI compatibility but unused in shader
uniform float u_sdfBufferPixels;
uniform vec2 u_resolution;
uniform vec2 u_atlasSize;
uniform sampler2D u_nodeDataTexture; // Shared texture with node position/size/shape data
uniform int u_nodeDataTextureWidth;  // Width of 2D node data texture for coordinate calculation
uniform sampler2D u_edgeDataTexture; // Shared texture with edge data
uniform int u_edgeDataTextureWidth;  // Width of 2D edge data texture for coordinate calculation
uniform sampler2D u_edgeFrameTexture; // Per-edge clamp (tStart, tEnd, straightenFactor, pathLength)
uniform int u_edgeFrameTextureWidth;
`).concat(h?"uniform float u_zoomSizeRatio;  // Zoom-based size ratio from zoomToSizeRatioFunction":"",`

// Edge path attribute texture uniforms (for curvature and other path attributes)
`).concat(m.uniformDeclarations,`

// ============================================================================
// Varyings
// ============================================================================

out vec2 v_texCoord;
out vec4 v_color;
`).concat(e?"out vec4 v_borderColor;":"",`
out float v_edgeFade;  // 0 = fully visible, 1 = fully faded (outside body)
out float v_alphaModifier;  // 0-1 based on label visibility ratio
out float v_fontScale;  // Ratio of rendered font size to atlas font size
`).concat(e?"out float v_positionMode;  // Position mode for conditional border (0=over needs border)":"",`

// ============================================================================
// Constants
// ============================================================================

const float bias = 255.0 / 254.0;
const float FADE_WIDTH_PIXELS = 15.0;  // Width of fade gradient in pixels
const float ATLAS_FONT_SIZE = `).concat(Le(Fc),`;  // Base font size used in SDF atlas
const float VERTICAL_CENTER_RATIO = `).concat(Le(Nc),`;  // Baseline to visual center ratio

// ============================================================================
// Path Attribute Variables (set in main, used by path functions)
// ============================================================================
// Path attributes are fetched from the edge attribute texture and stored in
// variables with v_ prefix (e.g., v_curvature) for path functions to access.
`).concat(m.vertexVaryingDeclarations.replace(/out /g,""),`

// Node size variables (set in main, used by some path functions like loops).
// These mirror the v_sourceNodeSize / v_targetNodeSize varyings in generator.ts,
// but are plain floats here since the label shader is vertex-only.
float v_sourceNodeSize;
float v_targetNodeSize;

// Shared preamble: shape SDFs, path functions + selectors, clamp, helpers.
`).concat(cs({paths:n,minVisibilityThreshold:o,fullVisibilityThreshold:u}),`

// ============================================================================
// Main
// ============================================================================

void main() {
  // -------------------------------------------------------------------------
  // Fetch edge data from edge texture (2 texels per edge)
  // -------------------------------------------------------------------------
  // Texel 0: sourceNodeIndex, targetNodeIndex, thickness, reserved
  // Texel 1: headLengthRatio, tailLengthRatio, pathId, extremityIds
  int edgeIdx = int(a_edgeIndex);
  int texel0Idx = edgeIdx * 2;
  int texel1Idx = edgeIdx * 2 + 1;
  ivec2 edgeTexCoord0 = ivec2(texel0Idx % u_edgeDataTextureWidth, texel0Idx / u_edgeDataTextureWidth);
  ivec2 edgeTexCoord1 = ivec2(texel1Idx % u_edgeDataTextureWidth, texel1Idx / u_edgeDataTextureWidth);
  vec4 edgeData0 = texelFetch(u_edgeDataTexture, edgeTexCoord0, 0);
  vec4 edgeData1 = texelFetch(u_edgeDataTexture, edgeTexCoord1, 0);

  // Unpack edge data
  int srcIdx = int(edgeData0.x);
  int tgtIdx = int(edgeData0.y);
  float thickness = edgeData0.z;
  // edgeData0.w is reserved
  float headLengthRatio = edgeData1.x;
  float tailLengthRatio = edgeData1.y;
  int pathId = int(edgeData1.z);  // Path type for multi-path support
  float baseFontSize = a_baseFontSize;

  // -------------------------------------------------------------------------
  // Fetch path attributes from edge attribute texture
  // -------------------------------------------------------------------------
  // Note: The fetch code uses 'edgeIdx' variable, so we set it to the attribute texture index
  {
    int edgeIdx = int(a_edgeAttrIndex);  // Use attribute texture index for path attributes
`).concat(m.fetchCode,`
`).concat(m.varyingAssignments,`
  }

  // -------------------------------------------------------------------------
  // Fetch node data from node texture (geometry texel + rotation-flags texel)
  // -------------------------------------------------------------------------
  vec4 srcNodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, srcIdx);
  vec4 tgtNodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, tgtIdx);

  vec2 source = srcNodeData.xy;
  vec2 target = tgtNodeData.xy;
  float sourceSize = srcNodeData.z;
  float targetSize = tgtNodeData.z;
  v_sourceNodeSize = sourceSize;
  v_targetNodeSize = targetSize;
  float charTextOffset = a_charMetrics.x;
  float charAdvance = a_charMetrics.y;
  float totalTextWidth = a_charMetrics.z;
  float positionMode = a_charMetrics.w;
  vec2 charSize = a_charDims.xy;
  vec2 charOffset = a_charDims.zw;
  float margin = a_labelParams.x;

  // -------------------------------------------------------------------------
  // Compute pixel-to-graph conversion (for fixed font size mode)
  // -------------------------------------------------------------------------
  // This converts screen pixels to graph units such that N pixels on screen
  // becomes N pixels regardless of zoom level.
  // matrixScaleX is how much the matrix scales graph units to clip space
  float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
  float pixelToGraph = 2.0 / (matrixScaleX * u_resolution.x);

  // -------------------------------------------------------------------------
  // Step 1: Convert thickness to WebGL units
  // -------------------------------------------------------------------------
  float webGLThickness = thickness * u_correctionRatio / u_sizeRatio;

  // -------------------------------------------------------------------------
  // Step 2: Compute body bounds (truncated at node boundaries + extremities)
  // -------------------------------------------------------------------------
  vec4 edgeClamp = readFrameTexel(u_edgeFrameTexture, u_edgeFrameTextureWidth, edgeIdx);
  vec3 bodyBounds = computeEdgeLabelBodyBounds(
    edgeClamp.x, edgeClamp.y, edgeClamp.w,
    webGLThickness, headLengthRatio, tailLengthRatio
  );
  float bodyStartDist = bodyBounds.x;
  float bodyEndDist = bodyBounds.y;
  float bodyLength = bodyBounds.z;

  // -------------------------------------------------------------------------
  // Step 3: Compute font scale and text dimensions
  // -------------------------------------------------------------------------
  // Font size modes:
  // - "fixed": Constant pixel size regardless of zoom, using pixelToGraph conversion
  // - "scaled": Scales with zoom using zoomToSizeRatioFunction
  `).concat(h?`// Scaled mode: font scales with zoom
  float fontScale = baseFontSize / ATLAS_FONT_SIZE * u_zoomSizeRatio;
  // Convert glyph-unit metrics to WebGL units (scales with zoom)
  float textWidthWebGL = totalTextWidth * fontScale * u_correctionRatio / u_sizeRatio;
  float charOffsetWebGL = charTextOffset * fontScale * u_correctionRatio / u_sizeRatio;
  float charAdvanceWebGL = charAdvance * fontScale * u_correctionRatio / u_sizeRatio;`:`// Fixed mode: font stays constant in screen pixels
  float fontScale = baseFontSize / ATLAS_FONT_SIZE;
  // Convert glyph-unit metrics to graph units using pixelToGraph (zoom-independent)
  float textWidthWebGL = totalTextWidth * fontScale * pixelToGraph;
  float charOffsetWebGL = charTextOffset * fontScale * pixelToGraph;
  float charAdvanceWebGL = charAdvance * fontScale * pixelToGraph;`,`

  // Font scale varying for fragment shader gamma scaling.
  // Ratio of rendered font size to atlas font size — used to tighten the
  // anti-aliasing band for large labels so they stay sharp.
  v_fontScale = fontScale;

  // -------------------------------------------------------------------------
  // Step 4: Alpha modifier from how much of the label fits in the body
  // -------------------------------------------------------------------------
  float alphaModifier = computeEdgeLabelAlpha(bodyLength, textWidthWebGL);

  // -------------------------------------------------------------------------
  // Step 5: Compute character center offset (truncation check moved to after curvature adjustment)
  // -------------------------------------------------------------------------
  // Body center in arc distance
  float bodyCenterDist = (bodyStartDist + bodyEndDist) * 0.5;

  float centerT = queryPathTAtDistance(pathId, bodyCenterDist, source, target);
  float screenDir = computeEdgeLabelScreenDir(pathId, centerT, source, target, u_matrix);

  // Reversed labels lay their characters out from target to source
  float readingSign = `).concat(c?"screenDir":"1.0",`;

  // Character center position relative to label center (on centerline, before curvature adjustment)
  float charCenterOffset = readingSign * (charOffsetWebGL + charAdvanceWebGL * 0.5 - textWidthWebGL * 0.5);

  // -------------------------------------------------------------------------
  // Step 6: Compute perpendicular offset based on position mode
  // -------------------------------------------------------------------------
  // Position modes: 0=over, 1=above, 2=below, 3=auto
  // Needed early for curvature-adaptive character spacing in Step 7
  float halfThickness = webGLThickness * 0.5;
  `).concat(h?`// Scaled mode: margin and text height scale with zoom (same factor as font)
  float marginWebGL = margin * u_zoomSizeRatio * u_correctionRatio / u_sizeRatio;
  float halfTextHeight = baseFontSize * 0.35 * u_zoomSizeRatio * u_correctionRatio / u_sizeRatio;`:`// Fixed mode: margin and text height stay constant in screen pixels
  float marginWebGL = margin * pixelToGraph;
  float halfTextHeight = baseFontSize * 0.35 * pixelToGraph;`,`
  float perpOffset = computeEdgeLabelPerpOffset(
    positionMode, halfThickness, marginWebGL, halfTextHeight, readingSign, screenDir
  );

  // -------------------------------------------------------------------------
  // Step 7: Position character on path using offset path traversal
  // -------------------------------------------------------------------------
  // For "over" mode (perpOffset = 0), use simple centerline placement
  // For above/below modes, walk along the offset path to find correct position
  float charT;

  if (perpOffset == 0.0) {
    // Simple case: place on centerline
    float charArcDist = bodyCenterDist + charCenterOffset;
    charT = queryPathTAtDistance(pathId, charArcDist, source, target);
  } else {
    // Offset path traversal: walk along the offset curve to find character position
    // This ensures even character spacing regardless of curvature

    `).concat(g?`// -----------------------------------------------------------------------
    // Corner skip setup for step/taxi edges with above/below labels
    // -----------------------------------------------------------------------
    // At concave corners (inner side of the bend), characters would bunch up
    // because the offset path has near-zero arc length. We detect corner
    // crossings during the offset path traversal and add skip distance.

    // Get corner t values and concavity
    vec2 cornerTs = queryGetCornerTs(pathId, source, target);
    vec2 concavity = queryGetCornerConcavity(pathId, source, target, perpOffset);

    // Skip distance in graph units, proportional to on-screen font size
    // For fixed mode: use pixelToGraph so gap stays constant regardless of zoom
    // For scaled mode: use the same conversion as text width
    `.concat(h?"float skipDistGraph = STEP_INNER_CORNER_SKIP_FACTOR * baseFontSize * u_zoomSizeRatio * u_correctionRatio / u_sizeRatio;":"float skipDistGraph = STEP_INNER_CORNER_SKIP_FACTOR * baseFontSize * pixelToGraph;",`

    // Corner t values for detecting crossings during traversal
    float corner1T = cornerTs.x;
    float corner2T = cornerTs.y;
    bool corner1IsConcave = concavity.x > 0.5;
    bool corner2IsConcave = concavity.y > 0.5;`):"",`

    // Target distance along offset path from center
    float targetOffsetDist = abs(charCenterOffset);

    // Handle center character (charCenterOffset ≈ 0) - no search needed
    if (targetOffsetDist < 0.0001) {
      charT = centerT;
    } else {
      vec2 centerPos = queryPathPosition(pathId, centerT, source, target);
      vec2 centerNormal = queryPathNormal(pathId, centerT, source, target);
      vec2 offsetCenter = centerPos + centerNormal * perpOffset;

      float searchDir = charCenterOffset > 0.0 ? 1.0 : -1.0;

      // Search bounds (t values for body start and end)
      float tBodyStart = queryPathTAtDistance(pathId, bodyStartDist, source, target);
      float tBodyEnd = queryPathTAtDistance(pathId, bodyEndDist, source, target);

      // Walk along offset path to find character position
      float accumDist = 0.0;
      vec2 prevOffsetPos = offsetCenter;
      float prevT = centerT;
      float foundT = centerT;

      // Search range depends on direction
      float tSearchEnd = searchDir > 0.0 ? tBodyEnd : tBodyStart;

      `).concat(g?`// Track which concave corners we've crossed to add skip distance
      bool crossedCorner1 = false;
      bool crossedCorner2 = false;
      float effectiveTargetDist = targetOffsetDist;`:"",`

      const int STEPS = 32;
      for (int i = 1; i <= STEPS; i++) {
        // Step along centerline t, from center toward target
        float stepT = centerT + searchDir * float(i) * abs(tSearchEnd - centerT) / float(STEPS);

        `).concat(g?`// Check for concave corner crossings and add skip distance
        // Corner 1 crossing check
        if (corner1IsConcave && !crossedCorner1) {
          bool crossingCorner1 = (searchDir > 0.0)
            ? (prevT < corner1T && stepT >= corner1T)
            : (prevT > corner1T && stepT <= corner1T);
          if (crossingCorner1) {
            crossedCorner1 = true;
            effectiveTargetDist += skipDistGraph;
          }
        }

        // Corner 2 crossing check
        if (corner2IsConcave && !crossedCorner2) {
          bool crossingCorner2 = (searchDir > 0.0)
            ? (prevT < corner2T && stepT >= corner2T)
            : (prevT > corner2T && stepT <= corner2T);
          if (crossingCorner2) {
            crossedCorner2 = true;
            effectiveTargetDist += skipDistGraph;
          }
        }`:"",`

        // Compute offset position at this t
        vec2 stepPos = queryPathPosition(pathId, stepT, source, target);
        vec2 stepNormal = queryPathNormal(pathId, stepT, source, target);
        vec2 offsetPos = stepPos + stepNormal * perpOffset;

        // Distance along offset path
        float segDist = length(offsetPos - prevOffsetPos);

        `).concat(g?`if (accumDist + segDist >= effectiveTargetDist) {
          // Interpolate within segment to find exact t
          float remaining = effectiveTargetDist - accumDist;
          float segT = remaining / max(segDist, 0.0001);
          foundT = mix(prevT, stepT, segT);
          break;
        }`:`if (accumDist + segDist >= targetOffsetDist) {
          // Interpolate within segment to find exact t
          float remaining = targetOffsetDist - accumDist;
          float segT = remaining / max(segDist, 0.0001);
          foundT = mix(prevT, stepT, segT);
          break;
        }`,`

        accumDist += segDist;
        prevOffsetPos = offsetPos;
        prevT = stepT;
        // Update foundT to last valid position in case loop exhausts without finding target
        foundT = stepT;
      }

      charT = foundT;
    }
  }

  // Get position and tangent at final character position
  vec2 pathPos = queryPathPosition(pathId, charT, source, target);
  vec2 tangent = queryPathTangent(pathId, charT, source, target);

  // Compute perpendicular direction (90 degrees from tangent)
  vec2 perpDir = vec2(-tangent.y, tangent.x);

  // Apply perpendicular offset to path position
  vec2 offsetPathPos = pathPos + perpDir * perpOffset;

  // -------------------------------------------------------------------------
  // Step 8: Build character quad
  // -------------------------------------------------------------------------
  // Character size in screen pixels
  vec2 charSizePixels = charSize * fontScale;

  // Character offset from origin to the atlas region's top-left corner.
  // bearingX/bearingY already include the SDF buffer.
  vec2 charOffsetPixels = charOffset * fontScale;

  // The character's local X offset from pathPos (which is at character center)
  float charLocalX = -charAdvance * 0.5 * fontScale;

  // Build quad position:
  // - Start at character origin (charLocalX on X axis, 0 on Y axis = baseline)
  // - Add bearing offset to get to atlas region corner
  // - Add quad corner * size to get vertex position
  vec2 quadPos;
  quadPos.x = charLocalX + charOffsetPixels.x + a_quadCorner.x * charSizePixels.x;
  // charOffset.y = -bearingY (negated), so -charOffsetPixels.y = bearingY * fontScale
  // (distance from baseline to atlas region top, positive = upward)
  // Quad corner (0,0) = bottom-left, (1,1) = top-right
  quadPos.y = -charOffsetPixels.y - charSizePixels.y * (1.0 - a_quadCorner.y);

  // Center vertically on the path by offsetting by half the visual text height
  // VERTICAL_CENTER_RATIO is the distance from baseline to visual center as a ratio of atlas font size
  float verticalCenterOffset = VERTICAL_CENTER_RATIO * ATLAS_FONT_SIZE * fontScale;
  quadPos.y -= verticalCenterOffset;

  // -------------------------------------------------------------------------
  // Step 9: Rotate quad to align with tangent
  // -------------------------------------------------------------------------
  // Rotation matrix from the reading direction
  // readingDir = (cos(angle), sin(angle)), so we can build rotation directly
  vec2 readingDir = tangent * readingSign;
  mat2 rotation = mat2(readingDir.x, readingDir.y, -readingDir.y, readingDir.x);

  // Convert pixel offset to WebGL units for rotation
  `).concat(h?"vec2 quadPosWebGL = quadPos * u_correctionRatio / u_sizeRatio; // Scaled mode":"vec2 quadPosWebGL = quadPos * pixelToGraph; // Fixed mode: use pixelToGraph for zoom-independent size",`

  // Rotate around character center on path
  vec2 rotatedOffset = rotation * quadPosWebGL;

  // Final position in graph space (using offset path position for above/below modes)
  vec2 worldPos = offsetPathPos + rotatedOffset;

  // -------------------------------------------------------------------------
  // Step 10: Transform to clip space
  // -------------------------------------------------------------------------
  vec3 clipPos = u_matrix * vec3(worldPos, 1.0);
  gl_Position = vec4(clipPos.xy, 0.0, 1.0);

  // -------------------------------------------------------------------------
  // Step 11: Texture coordinates
  // -------------------------------------------------------------------------
  // Flip Y for texture coordinates (texture Y goes down, quad Y goes up)
  vec2 texCorner = vec2(a_quadCorner.x, 1.0 - a_quadCorner.y);
  v_texCoord = (a_texCoords.xy + texCorner * a_texCoords.zw) / u_atlasSize;

  // -------------------------------------------------------------------------
  // Step 12: Pass color, border color, and alpha modifier
  // -------------------------------------------------------------------------
  v_color = a_color;
  v_color.a *= bias;
`).concat(e?`  v_borderColor = a_borderColor;
  v_borderColor.a *= bias;
  v_positionMode = positionMode;`:"",`
  v_alphaModifier = alphaModifier;

  // -------------------------------------------------------------------------
  // Step 13: Compute edge fade for soft truncation
  // -------------------------------------------------------------------------
  // Convert fade width from pixels to WebGL units
  `).concat(h?"float fadeWidthWebGL = FADE_WIDTH_PIXELS * u_correctionRatio / u_sizeRatio;":"float fadeWidthWebGL = FADE_WIDTH_PIXELS * pixelToGraph;",`

  // Compute the arc position of THIS VERTEX (not just character center)
  // The quad extends from charCenter - advance/2 to charCenter + advance/2
  // a_quadCorner.x is 0 for left edge, 1 for right edge
  float vertexLocalOffset = readingSign * (a_quadCorner.x - 0.5) * charAdvanceWebGL;
  float vertexArcOffset = charCenterOffset + vertexLocalOffset;

  // Compute distance from body edges (positive = inside body, negative = outside)
  float halfBody = bodyLength * 0.5;
  float distFromStart = vertexArcOffset + halfBody;  // Distance from body start edge
  float distFromEnd = halfBody - vertexArcOffset;    // Distance from body end edge
  float distFromEdge = min(distFromStart, distFromEnd);

  // Compute fade: 0 = fully visible (deep inside body), 1 = fully faded (at body edge)
  // Fade goes from 0 (at 2*fadeWidth inside) to 1 (at body edge)
  // This ensures text is fully transparent before reaching extremities
  v_edgeFade = 1.0 - smoothstep(0.0, fadeWidthWebGL * 2.0, distFromEdge);
}
`);return f}function zc(){var r=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},n=r.hasBorder,t=n===void 0?!1:n,e=`#version 300 es
precision highp float;

in vec2 v_texCoord;
in vec4 v_color;
`.concat(t?"in vec4 v_borderColor;":"",`
in float v_edgeFade;  // 0 = fully visible, 1 = fully faded
in float v_alphaModifier;  // 0-1 based on label visibility ratio
in float v_fontScale;  // Ratio of rendered font size to atlas font size
`).concat(t?"in float v_positionMode;  // Position mode (0=over, 1=above, 2=below, 3=auto)":"",`

uniform sampler2D u_atlas;
uniform float u_gamma;
uniform float u_sdfBuffer;
uniform float u_pixelRatio;
`).concat(t?"uniform float u_borderWidth;  // Border width in SDF units (normalized)":"",`

// Fragment output (single target - picking handled via separate pass)
out vec4 fragColor;

void main() {
  #ifdef PICKING_MODE
    // Edge labels are not pickable - discard all fragments in picking mode
    fragColor = vec4(0.0);
    discard;
  #else
  // SDF stores normalized distance: 0.5 = on edge, >0.5 = inside glyph
  float sdfValue = texture(u_atlas, v_texCoord).a;

  // Edge threshold accounting for SDF buffer padding
  float edge = 1.0 - u_sdfBuffer;

  // Scale gamma inversely with font scale so small labels get a wider AA band
  // (smoother) and large labels get a tighter band (sharper).
  float aaWidth = u_gamma / (u_pixelRatio * v_fontScale);

  // Apply edge fade for soft truncation at body boundaries
  // Also apply visibility-based alpha modifier for short edge labels
  float edgeAlpha = (1.0 - v_edgeFade) * v_alphaModifier;

`).concat(t?`  // Fill alpha: fully opaque inside the glyph
  float fillAlpha = smoothstep(edge - aaWidth, edge + aaWidth, sdfValue);

  // Only apply border for "over" position mode (v_positionMode == 0.0)
  // Labels positioned above/below/auto don't overlap the edge line and don't need borders
  if (v_positionMode < 0.5) {
    // Border rendering: compute alpha for both fill and border regions
    // Border extends from (edge - borderWidth) to edge
    float borderEdge = edge - u_borderWidth;

    // Border alpha: opaque in the border region (between borderEdge and edge)
    float borderAlpha = smoothstep(borderEdge - aaWidth, borderEdge + aaWidth, sdfValue);

    // Composite: fill on top of border
    // Border is visible where borderAlpha > 0 but fillAlpha < 1
    vec3 borderColorPremult = v_borderColor.rgb * v_borderColor.a * borderAlpha * edgeAlpha;
    vec3 fillColorPremult = v_color.rgb * v_color.a * fillAlpha * edgeAlpha;

    // Blend fill over border (fill replaces border where fill is opaque)
    float finalBorderAlpha = borderAlpha * (1.0 - fillAlpha);
    vec3 finalColor = fillColorPremult + v_borderColor.rgb * v_borderColor.a * finalBorderAlpha * edgeAlpha;
    float finalAlpha = (v_color.a * fillAlpha + v_borderColor.a * finalBorderAlpha) * edgeAlpha;

    fragColor = vec4(finalColor, finalAlpha);
  } else {
    // No border for above/below/auto positions - simple text rendering
    float finalAlpha = v_color.a * fillAlpha * edgeAlpha;
    fragColor = vec4(v_color.rgb * finalAlpha, finalAlpha);
  }`:`  // Smooth transition from transparent to opaque at glyph edge
  float alpha = smoothstep(edge - aaWidth, edge + aaWidth, sdfValue);

  // Premultiplied alpha output
  float finalAlpha = v_color.a * alpha * edgeAlpha;
  fragColor = vec4(v_color.rgb * finalAlpha, finalAlpha);`,`
  #endif
}
`);return e}function Mc(r){var n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:!1,t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"fixed",e=["u_matrix","u_sizeRatio","u_correctionRatio","u_pixelRatio","u_cameraAngle","u_sdfBufferPixels","u_resolution","u_atlasSize","u_atlas","u_gamma","u_sdfBuffer","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"];t==="scaled"&&e.push("u_zoomSizeRatio"),n&&e.push("u_borderWidth");var a=V(r),i;try{for(a.s();!(i=a.n()).done;){var s=i.value,o=V(s.uniforms),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;e.includes(u.name)||e.push(u.name)}}catch(d){o.e(d)}finally{o.f()}}}catch(d){a.e(d)}finally{a.f()}return e}function Wc(r){var n=r.hasBorder,t=n===void 0?!1:n,e=r.fontSizeMode,a=e===void 0?"fixed":e;return{vertexShader:Gc(r),fragmentShader:zc({hasBorder:t}),uniforms:Mc(r.paths,t,a)}}var Bc=new Map;function Oc(r){switch(r){case"over":return 0;case"above":return 1;case"below":return 2;case"auto":return 3;default:return 0}}function Uc(r,n,t,e){var a=e.color,i=e.margin,s=e.textBorder,o=fs(e),l=o.paths,u=o.fontSizeMode,d=o.minVisibilityThreshold,c=o.fullVisibilityThreshold,h=o.keepUpright,g=!!s,p=Wc({paths:l,hasBorder:g,fontSizeMode:u,minVisibilityThreshold:d,fullVisibilityThreshold:c,keepUpright:h}),b=(function(m){function f(y,x,v){var _;ye(this,f),_=Ne(this,f,[y,x,v]),I(_,"atlasTexture",null),I(_,"atlasNeedsUpdate",!1),I(_,"refreshTimeout",null),I(_,"labelGlyphCache",new Map),I(_,"edgeAttributeTexture",null);var T=tn();if(_.attributeLayout=et([].concat(ce(l),[T])),_.attrDescriptors=lr([].concat(ce(l),[T]),_.attributeLayout),_.edgeAttributeTexture=new sr(y,_.attributeLayout),_.packedAttributeData=new Float32Array(_.attributeLayout.floatsPerItem),_.atlasManager=new Kt,_.gamma=.025,_.sdfBuffer=ct.cutoff,_.atlasTexture=y.createTexture(),!_.atlasTexture)throw new Error("EdgeLabelProgram: failed to create atlas texture");y.bindTexture(y.TEXTURE_2D,_.atlasTexture),y.texParameteri(y.TEXTURE_2D,y.TEXTURE_WRAP_S,y.CLAMP_TO_EDGE),y.texParameteri(y.TEXTURE_2D,y.TEXTURE_WRAP_T,y.CLAMP_TO_EDGE),y.texParameteri(y.TEXTURE_2D,y.TEXTURE_MIN_FILTER,y.LINEAR),y.texParameteri(y.TEXTURE_2D,y.TEXTURE_MAG_FILTER,y.LINEAR),y.bindTexture(y.TEXTURE_2D,null),_.atlasManager.on(Kt.ATLAS_UPDATED_EVENT,function(){_.atlasNeedsUpdate=!0,_.refreshTimeout!==null&&clearTimeout(_.refreshTimeout),_.refreshTimeout=setTimeout(function(){_.refreshTimeout=null,_.renderer.refresh()},0)});var w={family:"sans-serif",weight:"normal",style:"normal"};return _.defaultFontKey=_.atlasManager.registerFont(w),_}return Ge(f,m),xe(f,[{key:"getDefinition",value:function(){var x=WebGL2RenderingContext,v=x.FLOAT,_=x.UNSIGNED_BYTE,T=x.TRIANGLE_STRIP,w=new Set,E=[],C=V(l),R;try{for(C.s();!(R=C.n()).done;){var G=R.value,D=V(G.attributes),S;try{for(D.s();!(S=D.n()).done;){var N=S.value,z=N.name.startsWith("a_")?N.name:"a_".concat(N.name);w.has(z)||(w.add(z),E.push({name:z,size:N.size,type:N.type}))}}catch(L){D.e(L)}finally{D.f()}}}catch(L){C.e(L)}finally{C.f()}return{VERTICES:4,VERTEX_SHADER_SOURCE:p.vertexShader,FRAGMENT_SHADER_SOURCE:p.fragmentShader,METHOD:T,UNIFORMS:p.uniforms,ATTRIBUTES:[{name:"a_edgeIndex",size:1,type:v},{name:"a_edgeAttrIndex",size:1,type:v},{name:"a_baseFontSize",size:1,type:v},{name:"a_charMetrics",size:4,type:v},{name:"a_charDims",size:4,type:v},{name:"a_texCoords",size:4,type:v},{name:"a_labelParams",size:2,type:v},{name:"a_color",size:4,type:_,normalized:!0}].concat(ce(g?[{name:"a_borderColor",size:4,type:_,normalized:!0}]:[]),ce(E.filter(function(L){return!["a_curvature","curvature"].includes(L.name)}))),CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:v}],CONSTANT_DATA:[[0,0],[1,0],[0,1],[1,1]]}}},{key:"prepareLabelGlyphs",value:function(x,v){if(v.hidden||!v.text){this.labelGlyphCache.delete(x);return}var _=v.text,T=v.fontKey||this.defaultFontKey;this.atlasManager.ensureGlyphs(_,T);var w=[],E=[],C=0,R=V(_),G;try{for(R.s();!(G=R.n()).done;){var D=G.value,S=D.codePointAt(0);if(S===void 0){w.push(void 0),E.push(C);continue}var N=this.atlasManager.getGlyph(S,T);w.push(N),E.push(C),N&&(C+=N.advance)}}catch(z){R.e(z)}finally{R.f()}this.labelGlyphCache.set(x,{glyphs:w,xOffsets:E,totalWidth:C})}},{key:"processCharacter",value:function(x,v,_,T){var w,E,C,R=this.floats,G=this.STRIDE,D=x*G,S=this.labelGlyphCache.get(v.parentKey);if(!S||!S.glyphs[T]){for(var N=0;N<G;N++)R[D+N]=0;return}var z=S.glyphs[T],L=S.xOffsets[T],A=f.labelColor,F=A&&_e(A)==="object"&&"color"in A&&A.color?A.color:v.color,P=dt(F),M=D;R[M++]=v.edgeIndex,R[M++]=(w=(E=this.edgeAttributeTexture)===null||E===void 0?void 0:E.getIndex(v.parentKey))!==null&&w!==void 0?w:0,R[M++]=v.size,R[M++]=L,R[M++]=z.advance,R[M++]=S.totalWidth,R[M++]=Oc(v.position),R[M++]=z.atlasWidth,R[M++]=z.atlasHeight,R[M++]=z.bearingX,R[M++]=-z.bearingY,R[M++]=z.atlasX,R[M++]=z.atlasY,R[M++]=z.atlasWidth,R[M++]=z.atlasHeight;var $=(C=f.labelMargin)!==null&&C!==void 0?C:v.margin;if(R[M++]=$,R[M++]=0,R[M++]=P,g&&s){var j;typeof s.color=="string"?j=s.color:j=s.color.color||"#ffffff",R[M++]=dt(j)}var O=new Set,q=V(l),Z;try{for(q.s();!(Z=q.n()).done;){var U=Z.value,ie=V(U.attributes),oe;try{for(ie.s();!(oe=ie.n()).done;){var de=oe.value,re=de.name.startsWith("a_")?de.name.slice(2):de.name;if(re!=="curvature"&&!O.has(re)){O.add(re);for(var te=0;te<de.size;te++)R[M++]=0}}}catch(ne){ie.e(ne)}finally{ie.f()}}}catch(ne){q.e(ne)}finally{q.f()}}},{key:"processEdgeLabel",value:function(x,v,_){if(this.prepareLabelGlyphs(x,_),this.edgeAttributeTexture&&!_.hidden&&_.text){this.edgeAttributeTexture.allocate(x);var T=this.packedAttributeData;ur(this.attrDescriptors,_.edgeAttributes,T,"",Bc,0),this.edgeAttributeTexture.updateAllAttributes(x,T)}return Fe(f,"processLabel",this)([x,v,_])}},{key:"updateAtlasTexture",value:function(){if(this.atlasNeedsUpdate){var x=this.normalProgram.gl,v=this.atlasManager.getTextures();if(v.length!==0){var _=v[0];x.bindTexture(x.TEXTURE_2D,this.atlasTexture),x.texImage2D(x.TEXTURE_2D,0,x.RGBA,_.width,_.height,0,x.RGBA,x.UNSIGNED_BYTE,_.data),x.bindTexture(x.TEXTURE_2D,null),this.atlasNeedsUpdate=!1}}}},{key:"setUniforms",value:function(x,v){var _=v.gl,T=v.uniformLocations,w=this.atlasManager.getTextures(),E=w.length>0?[w[0].width,w[0].height]:[1,1];if(_.uniformMatrix3fv(T.u_matrix,!1,x.matrix),_.uniform1f(T.u_sizeRatio,x.sizeRatio),_.uniform1f(T.u_correctionRatio,x.correctionRatio),_.uniform1f(T.u_pixelRatio,x.pixelRatio),_.uniform1f(T.u_cameraAngle,x.cameraAngle),_.uniform1f(T.u_sdfBufferPixels,ct.buffer),_.uniform2f(T.u_resolution,x.width,x.height),_.uniform2f(T.u_atlasSize,E[0],E[1]),_.uniform1f(T.u_gamma,this.gamma),_.uniform1f(T.u_sdfBuffer,this.sdfBuffer),_.activeTexture(_.TEXTURE0),_.bindTexture(_.TEXTURE_2D,this.atlasTexture),_.uniform1i(T.u_atlas,0),T.u_nodeDataTexture!==void 0&&_.uniform1i(T.u_nodeDataTexture,x.nodeDataTextureUnit),T.u_nodeDataTextureWidth!==void 0&&_.uniform1i(T.u_nodeDataTextureWidth,x.nodeDataTextureWidth),T.u_edgeDataTexture!==void 0&&_.uniform1i(T.u_edgeDataTexture,x.edgeDataTextureUnit),T.u_edgeDataTextureWidth!==void 0&&_.uniform1i(T.u_edgeDataTextureWidth,x.edgeDataTextureWidth),T.u_edgeFrameTexture!==void 0&&_.uniform1i(T.u_edgeFrameTexture,x.edgeFrameTextureUnit),T.u_edgeFrameTextureWidth!==void 0&&_.uniform1i(T.u_edgeFrameTextureWidth,x.edgeFrameTextureWidth),g&&s&&T.u_borderWidth!==void 0){var C=s.width/ct.buffer*this.sdfBuffer;_.uniform1f(T.u_borderWidth,C)}if(this.edgeAttributeTexture&&T.u_edgeAttributeTexture!==void 0&&(this.edgeAttributeTexture.bind(Tt),_.uniform1i(T.u_edgeAttributeTexture,Tt),_.uniform1i(T.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),_.uniform1i(T.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem())),u==="scaled"&&T.u_zoomSizeRatio!==void 0){var R=this.renderer.getSetting("zoomToSizeRatioFunction"),G=1/R(x.zoomRatio);_.uniform1f(T.u_zoomSizeRatio,G)}}},{key:"renderProgram",value:function(x,v){this.updateAtlasTexture(),this.atlasManager.hasPendingGlyphs()&&(this.atlasManager.flush(),this.updateAtlasTexture()),this.edgeAttributeTexture&&this.edgeAttributeTexture.upload(),Fe(f,"renderProgram",this)([x,v])}},{key:"registerFont",value:function(x){var v=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"normal",_=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"normal";return this.atlasManager.registerFont({family:x,weight:v,style:_})}},{key:"getAtlasManager",value:function(){return this.atlasManager}},{key:"ensureGlyphsReady",value:function(x,v){var _=v||this.defaultFontKey,T=V(x),w;try{for(T.s();!(w=T.n()).done;){var E=w.value;this.atlasManager.ensureGlyphs(E,_)}}catch(C){T.e(C)}finally{T.f()}this.atlasManager.flush()}},{key:"measureLabelAtlasWidth",value:function(x,v){var _=v||this.defaultFontKey;this.atlasManager.ensureGlyphs(x,_),this.atlasManager.hasPendingGlyphs()&&this.atlasManager.flush();var T=0,w=V(x),E;try{for(w.s();!(E=w.n()).done;){var C=E.value,R=C.codePointAt(0);if(R!==void 0){var G=this.atlasManager.getGlyph(R,_);G&&(T+=G.advance)}}}catch(D){w.e(D)}finally{w.f()}return T}},{key:"measureLabel",value:function(x,v,_){var T=this.measureLabelAtlasWidth(x,_),w=v/ct.fontSize;return{width:T*w,height:v,textHeight:v}}},{key:"kill",value:function(){var x=this.normalProgram.gl;this.refreshTimeout!==null&&(clearTimeout(this.refreshTimeout),this.refreshTimeout=null),this.atlasTexture&&(x.deleteTexture(this.atlasTexture),this.atlasTexture=null),this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),this.atlasManager.destroy(),this.labelGlyphCache.clear(),Fe(f,"kill",this)([])}}])})(is);return I(b,"labelColor",a),I(b,"labelMargin",i),new b(r,n,t)}function jc(){var r=`
// No extremity - always returns positive (outside)
float extremity_none(vec2 uv, float lengthRatio, float widthRatio) {
  return 1.0;
}
`;return{name:"none",glsl:r,length:0,widthFactor:1,margin:0,uniforms:[],attributes:[]}}function Hc(r,n,t,e,a,i,s){var o,l,u=us(e),d=u.paths,c=u.layers,h=u.defaultHead,g=u.defaultTail,p=[jc()].concat(ce(u.extremities)),b={},m={};d.forEach(function(D,S){return b[D.name]=S}),p.forEach(function(D,S){return m[D.name]=S});var f=(o=m[h])!==null&&o!==void 0?o:0,y=(l=m[g])!==null&&l!==void 0?l:0,x=null,v=et([].concat(ce(d),ce(c))),_=(function(D){function S(N,z,L){var A;ye(this,S),x||(x=yi({paths:d,extremities:p,layers:c,antialias:a})),A=Ne(this,S,[N,z,L]),I(A,"layerLifecycles",new Map),I(A,"needsShaderRegeneration",!1),I(A,"edgeAttributeTexture",null),I(A,"layout",v),I(A,"attrDescriptors",[]),I(A,"lifecycleIndexOffset",d.length),A._pickingBuffer=z,A.edgeAttributeTexture=new sr(N,A.layout),A.packedAttributeData=new Float32Array(A.layout.floatsPerItem),c.forEach(function(P,M){if(P.lifecycle){var $={gl:N,renderer:{refresh:function(){return L.refresh()}},getUniformLocation:function(O){return N.getUniformLocation(A.normalProgram.program,O)},requestShaderRegeneration:function(){A.needsShaderRegeneration=!0},requestRefresh:function(){L.refresh()}};A.layerLifecycles.set(M,P.lifecycle($))}}),A.layerLifecycles.forEach(function(P){var M;return(M=P.init)===null||M===void 0?void 0:M.call(P)});var F=new Map;return A.layerLifecycles.forEach(function(P,M){P.getAttributeData&&F.set(d.length+M,P)}),A.attrDescriptors=lr([].concat(ce(d),ce(c)),A.layout,F),A}return Ge(S,D),xe(S,[{key:"getAttributeTexture",value:function(){return this.edgeAttributeTexture}},{key:"resolveEdgeIds",value:function(z,L,A){var F=z,P=0,M=f,$=y,j=L?F.selfLoopPath:A&&F.parallelPath?F.parallelPath:F.path;j&&b[j]!==void 0&&(P=b[j]),F.head&&F.head!=="none"&&m[F.head]!==void 0&&(M=m[F.head]),F.tail&&F.tail!=="none"&&m[F.tail]!==void 0&&($=m[F.tail]);var O=p[M],q=p[$];return{pathId:P,headId:M,tailId:$,headLengthRatio:xt(O.length)?0:O.length,tailLengthRatio:xt(q.length)?0:q.length}}},{key:"getDefinition",value:function(){var z=WebGL2RenderingContext,L=z.TRIANGLE_STRIP,A=L,F=x;return{VERTICES:F.verticesPerEdge,VERTEX_SHADER_SOURCE:F.vertexShader,FRAGMENT_SHADER_SOURCE:F.fragmentShader,METHOD:A,UNIFORMS:F.uniforms,ATTRIBUTES:F.attributes,CONSTANT_ATTRIBUTES:F.constantAttributes,CONSTANT_DATA:F.constantData}}},{key:"maybeRegenerateShaders",value:function(){var z=this;if(this.needsShaderRegeneration){this.needsShaderRegeneration=!1;var L=c.map(function(O,q){var Z=z.layerLifecycles.get(q);return Z!=null&&Z.regenerate?Z.regenerate():O});x=yi({paths:d,extremities:p,layers:L,antialias:this.renderer.getSetting("antialiasEdges")});var A=this.normalProgram.gl,F=this.normalProgram,P=F.program,M=F.buffer,$=F.vertexShader,j=F.fragmentShader;A.deleteProgram(P),A.deleteBuffer(M),A.deleteShader($),A.deleteShader(j),this.normalProgram=this.getProgramInfo("normal",A,x.vertexShader,x.fragmentShader,this._pickingBuffer)}}},{key:"process",value:function(z,L,A,F,P,M){var $=L*this.STRIDE;if(P.visibility==="hidden"||A.visibility==="hidden"||F.visibility==="hidden"){for(var j=$+this.STRIDE;$<j;$++)this.floats[$]=0;this.floats[L*this.STRIDE]=rs;return}this.processVisibleItem(Qn(z),$,A,F,P,M)}},{key:"processVisibleItem",value:function(z,L,A,F,P,M){var $,j=this.floats,O=this.ints;j[L++]=M,j[L++]=dt(P.color),O[L++]=z,j[L++]=($=P.opacity)!==null&&$!==void 0?$:1;var q=this.packedAttributeData;ur(this.attrDescriptors,P,q,P.color,this.layerLifecycles,this.lifecycleIndexOffset),this.edgeAttributeTexture.updateAllAttributesAtRow(M,q)}},{key:"setUniforms",value:function(z,L){var A=this,F=L.gl,P=L.uniformLocations;P.u_matrix&&F.uniformMatrix3fv(P.u_matrix,!1,z.matrix),P.u_sizeRatio&&F.uniform1f(P.u_sizeRatio,z.sizeRatio),P.u_correctionRatio&&F.uniform1f(P.u_correctionRatio,z.correctionRatio),P.u_zoomRatio&&F.uniform1f(P.u_zoomRatio,z.zoomRatio),P.u_pixelRatio&&F.uniform1f(P.u_pixelRatio,z.pixelRatio),P.u_cameraAngle&&F.uniform1f(P.u_cameraAngle,z.cameraAngle),P.u_feather&&F.uniform1f(P.u_feather,z.antiAliasingFeather),P.u_minEdgeThickness&&F.uniform1f(P.u_minEdgeThickness,z.minEdgeThickness),P.u_pickingPadding&&F.uniform1f(P.u_pickingPadding,z.edgePickingPadding),P.u_nodeDataTexture&&F.uniform1i(P.u_nodeDataTexture,z.nodeDataTextureUnit),P.u_nodeDataTextureWidth&&F.uniform1i(P.u_nodeDataTextureWidth,z.nodeDataTextureWidth),P.u_edgeDataTexture&&F.uniform1i(P.u_edgeDataTexture,z.edgeDataTextureUnit),P.u_edgeDataTextureWidth&&F.uniform1i(P.u_edgeDataTextureWidth,z.edgeDataTextureWidth),P.u_edgeFrameTexture&&F.uniform1i(P.u_edgeFrameTexture,z.edgeFrameTextureUnit),P.u_edgeFrameTextureWidth&&F.uniform1i(P.u_edgeFrameTextureWidth,z.edgeFrameTextureWidth),this.edgeAttributeTexture&&this.layout.floatsPerItem>0&&(this.edgeAttributeTexture.bind(Tt),P.u_edgeAttributeTexture&&F.uniform1i(P.u_edgeAttributeTexture,Tt),P.u_edgeAttributeTextureWidth&&F.uniform1i(P.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),P.u_edgeAttributeTexelsPerEdge&&F.uniform1i(P.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem()));var M=new Set;d.forEach(function($){$.uniforms.forEach(function(j){M.has(j.name)||(M.add(j.name),A.setTypedUniform(j,L))})}),p.forEach(function($){$.uniforms.forEach(function(j){M.has(j.name)||(M.add(j.name),A.setTypedUniform(j,L))})}),c.forEach(function($){$.uniforms.forEach(function(j){M.has(j.name)||(M.add(j.name),A.setTypedUniform(j,L))})})}},{key:"render",value:function(z,L,A){this.maybeRegenerateShaders(),Fe(S,"render",this)([z,L,A])}},{key:"renderProgram",value:function(z,L){this.layerLifecycles.forEach(function(A){var F;return(F=A.beforeRender)===null||F===void 0?void 0:F.call(A)}),Fe(S,"renderProgram",this)([z,L])}},{key:"uploadAttributeTexture",value:function(){this.edgeAttributeTexture&&this.layout.floatsPerItem>0&&this.edgeAttributeTexture.upload()}},{key:"kill",value:function(){this.layerLifecycles.forEach(function(z){var L;return(L=z.kill)===null||L===void 0?void 0:L.call(z)}),this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),Fe(S,"kill",this)([])}}])})(St),T=p[f],w=p[y],E=Y({paths:d,headLengthRatio:xt(T.length)?0:T.length,tailLengthRatio:xt(w.length)?0:w.length},e.label),C=fs(E),R=function(){return{labelProgram:Uc(r,null,t,E),labelBackgroundProgram:Ic(r,n,t,{shaderConfig:C})}},G=new Ec(r,{paths:d,extremities:p,layers:c,nodeShapes:i,nodeLayers:s});return{edgeProgram:new _(r,null,t),createLabelPrograms:R,framePass:G}}function $c(r){return _e(r)==="object"&&"uniforms"in r&&Array.isArray(r.uniforms)}function Vc(r){return _e(r)==="object"&&"uniforms"in r&&"attributes"in r&&"glsl"in r}function qc(r){return _e(r)==="object"&&"uniforms"in r&&"attributes"in r&&"segments"in r}function Xc(r){return _e(r)==="object"&&"uniforms"in r&&"attributes"in r&&"length"in r}function Yc(r){return _e(r)==="object"&&"uniforms"in r&&"attributes"in r&&"glsl"in r}function Kc(r){return _e(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function Zc(r){return _e(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function Qc(r){return _e(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function Jc(r){if($c(r))return r;if(Kc(r))return{name:r.name,glsl:r.glsl,inradiusFactor:r.inradiusFactor,uniforms:[]};throw new Error("Invalid node shape specification: ".concat(JSON.stringify(r)))}function eh(r){if(Vc(r))return r;if(Pu(r))return{name:r.name,glsl:r.glsl,uniforms:[],attributes:[]};throw new Error("Invalid node layer specification: ".concat(JSON.stringify(r)))}function th(r){if(qc(r))return r;if(Zc(r))return{name:r.name,glsl:r.glsl,segments:r.segments,uniforms:[],attributes:[]};throw new Error("Invalid edge path specification: ".concat(JSON.stringify(r)))}function nh(r){if(Yc(r))return r;if(Iu(r))return{name:r.name,glsl:r.glsl,uniforms:[],attributes:[]};throw new Error("Invalid edge layer specification: ".concat(JSON.stringify(r)))}function rh(r){if(Xc(r))return r;if(Qc(r))return{name:r.name,glsl:r.glsl,length:r.length,widthFactor:r.widthFactor,margin:0,uniforms:[],attributes:[]};throw new Error("Invalid edge extremity specification: ".concat(JSON.stringify(r)))}function gs(r){var n,t,e=(n=r?.shapes)!==null&&n!==void 0?n:$r.shapes,a=(t=r?.layers)!==null&&t!==void 0?t:$r.layers,i=e.map(Jc),s=a.map(eh);if(i.length===0)throw new Error("At least one node shape must be specified.");if(s.length===0)throw new Error("At least one node layer must be specified.");return{shapes:i,layers:s}}function ah(r){var n,t,e,a=(n=r?.paths)!==null&&n!==void 0?n:$n.paths,i=(t=r?.extremities)!==null&&t!==void 0?t:$n.extremities,s=(e=r?.layers)!==null&&e!==void 0?e:$n.layers,o=a.map(th),l=i.map(rh).filter(function(d){return d!==null}),u=s.map(nh);if(o.length===0)throw new Error("At least one edge path must be specified.");if(u.length===0)throw new Error("At least one edge layer must be specified.");return{paths:o,extremities:l,layers:u}}function ps(r,n){var t={},e=V(r),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;i.variables&&Object.assign(t,i.variables)}}catch(s){e.e(s)}finally{e.f()}return Object.assign(t,n||{}),t}function ih(r,n,t,e,a){var i=gs(e),s=i.shapes,o=i.layers,l=ps(s,e?.variables),u=ac(r,n,t,{shapes:s,layers:o,label:e?.label,backdrop:e?.backdrop,labelAttachments:e?.labelAttachments},a);return Y(Y({},u),{},{variables:l})}function oh(r,n,t,e,a,i){var s=ah(e),o=s.paths,l=s.extremities,u=s.layers,d=gs(i),c=d.shapes,h=d.layers,g=ps(o,e?.variables),p=Hc(r,n,t,{paths:o,extremities:l,layers:u,defaultHead:e?.defaultHead,defaultTail:e?.defaultTail,label:e?.label},a,c,h);return Y(Y({},p),{},{variables:g,paths:o})}var sh=2;function lh(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:sh,a=n.canvas,i=a.width,s=a.height,o=t.x,l=t.y,u=t.rowHeight,d=t.maxRowWidth,c={},h=[],g=V(r),p;try{for(g.s();!(p=g.n()).done;){var b=p.value,m=b.width+e,f=b.height+e;if(m>i||f>s||o+m>i&&l+u+f>s){h.push(b);continue}o+m>i&&(d=Math.max(d,o),o=0,l+=u,u=f),b.draw(n,o,l),c[b.key]={x:o,y:l,width:b.width,height:b.height},o+=m,u=Math.max(u,f)}}catch(y){g.e(y)}finally{g.f()}return d=Math.max(d,o),{atlas:c,cursor:{x:o,y:l,rowHeight:u,maxRowWidth:d},remaining:h}}function qe(r,n,t,e){var a=Object.defineProperty;try{a({},"",{})}catch{a=0}qe=function(i,s,o,l){function u(d,c){qe(i,d,function(h){return this._invoke(d,c,h)})}s?a?a(i,s,{value:o,enumerable:!l,configurable:!l,writable:!l}):i[s]=o:(u("next",0),u("throw",1),u("return",2))},qe(r,n,t,e)}function Ye(){var r,n,t=typeof Symbol=="function"?Symbol:{},e=t.iterator||"@@iterator",a=t.toStringTag||"@@toStringTag";function i(g,p,b,m){var f=p&&p.prototype instanceof o?p:o,y=Object.create(f.prototype);return qe(y,"_invoke",(function(x,v,_){var T,w,E,C=0,R=_||[],G=!1,D={p:0,n:0,v:r,a:S,f:S.bind(r,4),d:function(N,z){return T=N,w=0,E=r,D.n=z,s}};function S(N,z){for(w=N,E=z,n=0;!G&&C&&!L&&n<R.length;n++){var L,A=R[n],F=D.p,P=A[2];N>3?(L=P===z)&&(E=A[(w=A[4])?5:(w=3,3)],A[4]=A[5]=r):A[0]<=F&&((L=N<2&&F<A[1])?(w=0,D.v=z,D.n=A[1]):F<P&&(L=N<3||A[0]>z||z>P)&&(A[4]=N,A[5]=z,D.n=P,w=0))}if(L||N>1)return s;throw G=!0,z}return function(N,z,L){if(C>1)throw TypeError("Generator is already running");for(G&&z===1&&S(z,L),w=z,E=L;(n=w<2?r:E)||!G;){T||(w?w<3?(w>1&&(D.n=-1),S(w,E)):D.n=E:D.v=E);try{if(C=2,T){if(w||(N="next"),n=T[N]){if(!(n=n.call(T,E)))throw TypeError("iterator result is not an object");if(!n.done)return n;E=n.value,w<2&&(w=0)}else w===1&&(n=T.return)&&n.call(T),w<2&&(E=TypeError("The iterator does not provide a '"+N+"' method"),w=1);T=r}else if((n=(G=D.n<0)?E:x.call(v,D))!==s)break}catch(A){T=r,w=1,E=A}finally{C=1}}return{value:n,done:G}}})(g,b,m),!0),y}var s={};function o(){}function l(){}function u(){}n=Object.getPrototypeOf;var d=[][e]?n(n([][e]())):(qe(n={},e,function(){return this}),n),c=u.prototype=o.prototype=Object.create(d);function h(g){return Object.setPrototypeOf?Object.setPrototypeOf(g,u):(g.__proto__=u,qe(g,a,"GeneratorFunction")),g.prototype=Object.create(c),g}return l.prototype=u,qe(c,"constructor",u),qe(u,"constructor",l),l.displayName="GeneratorFunction",qe(u,a,"GeneratorFunction"),qe(c),qe(c,a,"Generator"),qe(c,e,function(){return this}),qe(c,"toString",function(){return"[object Generator]"}),(Ye=function(){return{w:i,m:h}})()}function _i(r,n,t,e,a,i,s){try{var o=r[i](s),l=o.value}catch(u){return void t(u)}o.done?n(l):Promise.resolve(l).then(e,a)}function Zt(r){return function(){var n=this,t=arguments;return new Promise(function(e,a){var i=r.apply(n,t);function s(l){_i(i,e,a,s,o,"next",l)}function o(l){_i(i,e,a,s,o,"throw",l)}s(void 0)})}}var Wn=new Map,Ti=!1;function uh(r){return new Promise(function(n,t){var e=new FileReader;e.onload=function(){return n(e.result)},e.onerror=t,e.readAsDataURL(r)})}function dh(r){if(!Wn.has(r)){var n=fetch(r).then(function(t){return t.blob()}).then(uh).catch(function(){return Wn.delete(r),null});Wn.set(r,n)}return Wn.get(r)}function ch(r){return Qr.apply(this,arguments)}function Qr(){return Qr=Zt(Ye().m(function r(n){var t,e,a;return Ye().w(function(i){for(;;)switch(i.n){case 0:return t=document.createElement("div"),t.innerHTML=n,e=Array.from(t.querySelectorAll("img[src]")),a=e.filter(function(s){return!s.getAttribute("src").startsWith("data:")}),i.n=1,Promise.all(a.map((function(){var s=Zt(Ye().m(function o(l){var u;return Ye().w(function(d){for(;;)switch(d.n){case 0:return d.n=1,dh(l.getAttribute("src"));case 1:u=d.v,u&&l.setAttribute("src",u);case 2:return d.a(2)}},o)}));return function(o){return s.apply(this,arguments)}})()));case 1:return i.a(2,t.innerHTML)}},r)})),Qr.apply(this,arguments)}function vs(r){return Jr.apply(this,arguments)}function Jr(){return Jr=Zt(Ye().m(function r(n){var t,e,a,i,s,o,l,u,d,c,h,g,p,b=arguments;return Ye().w(function(m){for(;;)switch(m.n){case 0:if(t=b.length>1&&b[1]!==void 0?b[1]:1,e=n instanceof SVGElement?new XMLSerializer().serializeToString(n):n,a=new DOMParser,i=a.parseFromString(e,"image/svg+xml"),s=i.querySelector("svg"),s){m.n=1;break}return m.a(2,null);case 1:if(o=parseFloat(s.getAttribute("width")||""),l=parseFloat(s.getAttribute("height")||""),(!(o>0)||!(l>0))&&(u=s.getAttribute("viewBox"),u&&(d=u.trim().split(/[\s,]+/),o=parseFloat(d[2]),l=parseFloat(d[3]))),!(!(o>0)||!(l>0))){m.n=2;break}return console.warn("Sigma: SVG label attachment has no parseable dimensions — skipped."),m.a(2,null);case 2:return c=Math.ceil(o*t),h=Math.ceil(l*t),g=new Blob([e],{type:"image/svg+xml"}),p=URL.createObjectURL(g),m.a(2,new Promise(function(f){var y=new Image;y.onload=function(){var x=document.createElement("canvas");x.width=c,x.height=h,x.getContext("2d").drawImage(y,0,0,c,h),URL.revokeObjectURL(p);try{x.getContext("2d").getImageData(0,0,1,1)}catch(v){if(v instanceof DOMException&&v.name==="SecurityError"){Ti||(Ti=!0,console.warn('Sigma: A label attachment was skipped because the rendered canvas is tainted. SVG with <foreignObject> (used by the "html" attachment type) is blocked in Chromium and Safari. Use type: "canvas" with Canvas 2D rendering instead.')),f(null);return}throw v}f(x)},y.onerror=function(){URL.revokeObjectURL(p),f(null)},y.src=p}))}},r)})),Jr.apply(this,arguments)}function hh(r,n){var t=document.createElement("div");t.style.cssText="position:fixed;left:-99999px;top:0;visibility:hidden;width:max-content;height:max-content",t.innerHTML=(n?"<style>".concat(n,"</style>"):"")+r,document.body.appendChild(t);var e=t.getBoundingClientRect(),a=e.width,i=e.height;return document.body.removeChild(t),{width:Math.ceil(a),height:Math.ceil(i)}}function fh(r,n,t,e){return ea.apply(this,arguments)}function ea(){return ea=Zt(Ye().m(function r(n,t,e,a){var i,s,o,l,u,d,c,h,g=arguments;return Ye().w(function(p){for(;;)switch(p.n){case 0:return i=g.length>4&&g[4]!==void 0?g[4]:1,s=n instanceof HTMLElement?n.outerHTML:n,p.n=1,ch(s);case 1:return o=p.v,(e==null||a==null)&&(l=hh(o,t),e=e??l.width,a=a??l.height),u=Math.ceil(e*i),d=Math.ceil(a*i),c=t?"<style>".concat(t,"</style>"):"",h='<svg xmlns="http://www.w3.org/2000/svg" '+'width="'.concat(u,'" height="').concat(d,'" viewBox="0 0 ').concat(e," ").concat(a,'">')+'<foreignObject width="'.concat(e,'" height="').concat(a,'">')+'<body xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0">'.concat(c).concat(o,"</body>")+"</foreignObject></svg>",p.a(2,vs(h,1))}},r)})),ea.apply(this,arguments)}function gh(r){return ta.apply(this,arguments)}function ta(){return ta=Zt(Ye().m(function r(n){var t,e=arguments,a;return Ye().w(function(i){for(;;)switch(i.n){case 0:t=e.length>1&&e[1]!==void 0?e[1]:1,a=n.type,i.n=a==="canvas"?1:a==="svg"?2:a==="html"?3:4;break;case 1:return i.a(2,n.canvas);case 2:return i.a(2,vs(n.svg,t));case 3:return i.a(2,fh(n.html,n.css,n.width,n.height,t));case 4:return i.a(2)}},r)})),ta.apply(this,arguments)}var jt=2048,ph=(function(){function r(n,t,e){ye(this,r),I(this,"cache",new Map),I(this,"pending",new Set),I(this,"atlas",{}),I(this,"glTexture",null),I(this,"dirty",!0),this.gl=n,this.renderers=t,this.scheduleRender=e,this.packCanvas=document.createElement("canvas"),this.packCanvas.width=jt,this.packCanvas.height=jt,this.packCtx=this.packCanvas.getContext("2d")}return xe(r,[{key:"renderAttachment",value:function(t,e,a){var i=this,s="".concat(t,":").concat(e);if(!(this.cache.has(s)||this.pending.has(s))){var o=this.renderers[e];if(o){var l=o(a);if(l){this.pending.add(s);var u=a.pixelRatio;Promise.resolve(l).then((function(){var d=Zt(Ye().m(function c(h){var g;return Ye().w(function(p){for(;;)switch(p.n){case 0:if(i.pending.has(s)){p.n=1;break}return p.a(2);case 1:if(i.pending.delete(s),h){p.n=2;break}return p.a(2);case 2:return p.n=3,gh(h,u);case 3:if(g=p.v,!(!g||g.width===0||g.height===0)){p.n=4;break}return p.a(2);case 4:i.cache.set(s,{image:g,width:g.width,height:g.height}),i.dirty=!0,i.scheduleRender();case 5:return p.a(2)}},c)}));return function(c){return d.apply(this,arguments)}})())}}}}},{key:"regenerateAtlas",value:function(){if(this.dirty){this.dirty=!1;var t=[];if(this.cache.forEach(function(u,d){t.push({key:d,width:u.width,height:u.height,draw:function(h,g,p){h.drawImage(u.image,g,p)}})}),t.length===0){this.atlas={},this.deleteGLTexture();return}var e={x:0,y:0,rowHeight:0,maxRowWidth:0};this.packCtx.clearRect(0,0,jt,jt);var a=lh(t,this.packCtx,e),i=a.atlas,s=a.remaining;this.atlas=i,s.length>0&&console.warn("Sigma: ".concat(s.length," label attachment(s) could not fit in the ").concat(jt,"x").concat(jt," atlas and will not be rendered.")),this.deleteGLTexture();var o=this.gl,l=o.createTexture();o.activeTexture(o.TEXTURE0+Ra),o.bindTexture(o.TEXTURE_2D,l),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),o.texImage2D(o.TEXTURE_2D,0,o.RGBA,o.RGBA,o.UNSIGNED_BYTE,this.packCanvas),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),this.glTexture=l}}},{key:"bindTexture",value:function(t){if(this.glTexture){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.glTexture)}}},{key:"getEntry",value:function(t,e){var a="".concat(t,":").concat(e);return this.atlas[a]||null}},{key:"invalidateNode",value:function(t){var e="".concat(t,":"),a=V(this.cache.keys()),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;s.startsWith(e)&&(this.cache.delete(s),this.dirty=!0)}}catch(d){a.e(d)}finally{a.f()}var o=V(this.pending),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;u.startsWith(e)&&this.pending.delete(u)}}catch(d){o.e(d)}finally{o.f()}}},{key:"restore",value:function(){this.glTexture=null,this.dirty=!0}},{key:"clear",value:function(){this.cache.clear(),this.pending.clear(),this.atlas={},this.dirty=!0,this.deleteGLTexture()}},{key:"kill",value:function(){this.clear(),this.packCanvas=null,this.packCtx=null,this.gl=null}},{key:"deleteGLTexture",value:function(){this.glTexture&&(this.gl.deleteTexture(this.glTexture),this.glTexture=null)}}])})(),Si=(function(){function r(n){ye(this,r),I(this,"buckets",new Map),I(this,"keyDepth",new Map);var t=V(n),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;this.buckets.set(a,new Set)}}catch(i){t.e(i)}finally{t.f()}}return xe(r,[{key:"has",value:function(t){return this.keyDepth.has(t)}},{key:"getBucket",value:function(t){return this.buckets.get(t)}},{key:"set",value:function(t,e){var a,i=this.keyDepth.get(t);if(i!==e){var s=this.buckets.get(e);if(!s)throw new Error('Sigma: "'.concat(e,'" is not a declared depth layer'));i!==void 0&&((a=this.buckets.get(i))===null||a===void 0||a.delete(t)),s.add(t),this.keyDepth.set(t,e)}}},{key:"remove",value:function(t){var e=this.keyDepth.get(t);e!==void 0&&(this.buckets.get(e).delete(t),this.keyDepth.delete(t))}},{key:"clearAll",value:function(){var t=V(this.buckets.values()),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;a.clear()}}catch(i){t.e(i)}finally{t.f()}this.keyDepth.clear()}},{key:"getSorted",value:function(t,e){var a=this.buckets.get(t);return!a||a.size===0?[]:ce(a).sort(function(i,s){return e(i)-e(s)})}}])})(),vh=(function(r){function n(t,e){return ye(this,n),Ne(this,n,[t,2,e])}return Ge(n,r),xe(n,[{key:"updateNode",value:function(e,a,i,s,o,l,u,d){var c=this.indexMap.get(e);if(c===void 0)throw new Error('Node "'.concat(e,'" not allocated in NodeDataTexture'));var h=It(d),g=we(h,4),p=g[0],b=g[1],m=g[2],f=g[3],y=c*2*4;this.data[y]=a,this.data[y+1]=i,this.data[y+2]=s,this.data[y+3]=o,this.data[y+4]=l,this.data[y+5]=u,this.data[y+6]=p*65536+b*256+m,this.data[y+7]=f/255,this.markDirty(c)}}])})(wa),mh=1024,bh=1.5,Ei=(function(){function r(n,t){var e;if(ye(this,r),I(this,"texture",null),I(this,"framebuffer",null),!n.getExtension("EXT_color_buffer_float"))throw new Error("sigma: EXT_color_buffer_float is required for label/edge placement but is unavailable in this WebGL2 context.");this.gl=n,this.maxTextureSize=n.getParameter(n.MAX_TEXTURE_SIZE),this.channels=t.channels,this.capacity=this.roundUpToPowerOfTwo((e=t.initialCapacity)!==null&&e!==void 0?e:mh);var a=this.computeDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.create()}return xe(r,[{key:"roundUpToPowerOfTwo",value:function(t){return Math.pow(2,Math.ceil(Math.log2(Math.max(1,t))))}},{key:"computeDimensions",value:function(t){var e=Math.min(t,this.maxTextureSize),a=Math.ceil(t/e);return{width:e,height:a}}},{key:"create",value:function(){var t=this.gl,e=this.channels===1?t.R32F:t.RGBA32F,a=this.channels===1?t.RED:t.RGBA;if(this.texture=t.createTexture(),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture),t.texImage2D(t.TEXTURE_2D,0,e,this.textureWidth,this.textureHeight,0,a,t.FLOAT,null),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),this.framebuffer=t.createFramebuffer(),t.bindFramebuffer(t.FRAMEBUFFER,this.framebuffer),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,this.texture,0),t.checkFramebufferStatus(t.FRAMEBUFFER)!==t.FRAMEBUFFER_COMPLETE)throw new Error("sigma: float framebuffer for frame-pass placement is incomplete.");t.bindFramebuffer(t.FRAMEBUFFER,null),t.bindTexture(t.TEXTURE_2D,null)}},{key:"ensureCapacity",value:function(t){if(!(t<=this.capacity)){var e=this.gl;this.capacity=this.roundUpToPowerOfTwo(Math.ceil(t*bh));var a=this.computeDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.texture&&e.deleteTexture(this.texture),this.framebuffer&&e.deleteFramebuffer(this.framebuffer),this.create()}}},{key:"bindAsRenderTarget",value:function(){var t=this.gl;t.bindFramebuffer(t.FRAMEBUFFER,this.framebuffer),t.viewport(0,0,this.textureWidth,this.textureHeight)}},{key:"bind",value:function(t){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.texture)}},{key:"getTexture",value:function(){return this.texture}},{key:"getTextureWidth",value:function(){return this.textureWidth}},{key:"getTextureHeight",value:function(){return this.textureHeight}},{key:"restore",value:function(){this.gl.getExtension("EXT_color_buffer_float"),this.create()}},{key:"kill",value:function(){var t=this.gl;this.texture&&(t.deleteTexture(this.texture),this.texture=null),this.framebuffer&&(t.deleteFramebuffer(this.framebuffer),this.framebuffer=null)}}])})(),yh=(function(r){function n(t,e){return ye(this,n),Ne(this,n,[t,2,e])}return Ge(n,r),xe(n,[{key:"updateEdge",value:function(e,a,i,s,o,l){var u=arguments.length>6&&arguments[6]!==void 0?arguments[6]:0,d=arguments.length>7&&arguments[7]!==void 0?arguments[7]:0,c=arguments.length>8&&arguments[8]!==void 0?arguments[8]:0,h=this.indexMap.get(e);if(h===void 0)throw new Error('Edge "'.concat(e,'" not allocated in EdgeDataTexture'));var g=h*this.TEXELS_PER_ITEM*4;this.data[g+0]=a,this.data[g+1]=i,this.data[g+2]=s,this.data[g+3]=0,this.data[g+4]=o,this.data[g+5]=l,this.data[g+6]=u,this.data[g+7]=(d&15)<<4|c&15,this.markDirty(h)}}])})(wa);function xh(r,n){if(r==null)return{};var t={};for(var e in r)if({}.hasOwnProperty.call(r,e)){if(n.indexOf(e)!==-1)continue;t[e]=r[e]}return t}function wi(r,n){if(r==null)return{};var t,e,a=xh(r,n);if(Object.getOwnPropertySymbols){var i=Object.getOwnPropertySymbols(r);for(e=0;e<i.length;e++)t=i[e],n.indexOf(t)===-1&&{}.propertyIsEnumerable.call(r,t)&&(a[t]=r[t])}return a}var _h=["factor"],Th=["factor"],Ai=1.5,Er={x:.5,y:.5,angle:0,ratio:1},Ri=(function(r){function n(){var t;ye(this,n);for(var e=arguments.length,a=new Array(e),i=0;i<e;i++)a[i]=arguments[i];return t=Ne(this,n,[].concat(a)),I(t,"minRatio",null),I(t,"maxRatio",null),I(t,"enabled",!0),I(t,"enabledZooming",!0),I(t,"enabledPanning",!0),I(t,"enabledRotation",!0),I(t,"constrainState",null),I(t,"state",Y({},Er)),I(t,"previousState",Y({},Er)),I(t,"nextFrame",null),I(t,"currentAnimationFrom",null),I(t,"currentAnimationTo",null),I(t,"animationCallback",null),t}return Ge(n,r),xe(n,[{key:"x",get:function(){return this.state.x}},{key:"y",get:function(){return this.state.y}},{key:"angle",get:function(){return this.state.angle}},{key:"ratio",get:function(){return this.state.ratio}},{key:"getState",value:function(){return Y({},this.state)}},{key:"getPreviousState",value:function(){return Y({},this.previousState)}},{key:"getBoundedRatio",value:function(e){var a=e;return typeof this.minRatio=="number"&&(a=Math.max(a,this.minRatio)),typeof this.maxRatio=="number"&&(a=Math.min(a,this.maxRatio)),a}},{key:"validateState",value:function(e){var a=this.getState();return this.enabledPanning&&typeof e.x=="number"&&(a.x=e.x),this.enabledPanning&&typeof e.y=="number"&&(a.y=e.y),this.enabledZooming&&typeof e.ratio=="number"&&(a.ratio=this.getBoundedRatio(e.ratio)),this.enabledRotation&&typeof e.angle=="number"&&(a.angle=e.angle),this.constrainState?this.constrainState(a):a}},{key:"isAnimating",value:function(){return this.nextFrame!==null}},{key:"setState",value:function(e){if(!this.enabled)return this;var a=this.validateState(e);return sd(this.state,a)?this:(this.previousState=this.state,this.state=a,this.emit("updated",this.getState()),this)}},{key:"updateState",value:function(e){return this.setState(e(this.getState())),this}},{key:"animate",value:function(e,a){var i=this;return this.enabled?new Promise(function(s){return i.runAnimation(e,Y(Y({},dd),a),s)}):Promise.resolve()}},{key:"cancelAnimation",value:function(){return this.nextFrame!==null&&(cancelAnimationFrame(this.nextFrame),this.nextFrame=null),this.resolveAnimation(),this.emitAnimationEnd(!1),this}},{key:"zoomIn",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},a=e.factor,i=a===void 0?Ai:a,s=wi(e,_h);return this.animate({ratio:this.ratio/i},s)}},{key:"zoomOut",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},a=e.factor,i=a===void 0?Ai:a,s=wi(e,Th);return this.animate({ratio:this.ratio*i},s)}},{key:"reset",value:function(e){return this.animate(Er,e)}},{key:"runAnimation",value:function(e,a,i){var s=this,o=Bo(a.easing),l=Date.now(),u=this.getState(),d=this.validateState(e),c=function(){if(!s.enabled){s.cancelAnimation();return}var g=a.duration>0?(Date.now()-l)/a.duration:1;if(g>=1){s.nextFrame=null,s.setState(d),s.resolveAnimation(),s.emitAnimationEnd(!0);return}var p=o(g);s.setState({x:u.x+(d.x-u.x)*p,y:u.y+(d.y-u.y)*p,angle:u.angle+(d.angle-u.angle)*p,ratio:u.ratio+(d.ratio-u.ratio)*p}),s.nextFrame=requestAnimationFrame(c)};this.cancelAnimation(),this.currentAnimationFrom=u,this.currentAnimationTo=d,this.animationCallback=i,this.emit("animationStart",{from:u,to:d}),c()}},{key:"resolveAnimation",value:function(){var e=this.animationCallback;this.animationCallback=null,e&&e()}},{key:"emitAnimationEnd",value:function(e){var a=this.currentAnimationFrom,i=this.currentAnimationTo;!a||!i||(this.currentAnimationFrom=null,this.currentAnimationTo=null,this.emit("animationEnd",{from:a,to:i,completed:e}))}}],[{key:"from",value:function(e){var a=new n;return a.setState(e)}}])})(ba);function Xe(r,n){var t=n.getBoundingClientRect();return{x:r.clientX-t.left,y:r.clientY-t.top}}function ut(r,n){var t=Y(Y({},Xe(r,n)),{},{sigmaDefaultPrevented:!1,preventSigmaDefault:function(){t.sigmaDefaultPrevented=!0},original:r});return t}function Rt(r){var n="x"in r?r:Y(Y({},r.touches[0]||r.previousTouches[0]),{},{original:r.original,sigmaDefaultPrevented:r.sigmaDefaultPrevented,preventSigmaDefault:function(){r.sigmaDefaultPrevented=!0,n.sigmaDefaultPrevented=!0}});return n}function Sh(r,n){var t=ut(r,n);return t.delta=ms(r),t}var Eh=2;function Xn(r){for(var n=[],t=0,e=Math.min(r.length,Eh);t<e;t++)n.push(r[t]);return n}function gn(r,n,t){var e={touches:Xn(r.touches).map(function(a){return Xe(a,t)}),previousTouches:n.map(function(a){return Xe(a,t)}),sigmaDefaultPrevented:!1,preventSigmaDefault:function(){e.sigmaDefaultPrevented=!0},original:r};return e}function ms(r){if(typeof r.deltaY<"u")return r.deltaY*-3/360;if(typeof r.detail<"u")return r.detail/-9;throw new Error("Captor: could not extract delta from event.")}var bs=(function(r){function n(t,e){var a;return ye(this,n),a=Ne(this,n),a.container=t,a.renderer=e,a}return Ge(n,r),xe(n)})(ba),wh=["doubleClickTimeout","doubleClickZoomingDuration","doubleClickZoomingRatio","dragTimeout","draggedEventsTolerance","enableCameraMouseRotation","gestureTarget","inertiaDuration","inertiaRatio","zoomDuration","zoomingRatio"],Ah=wh.reduce(function(r,n){return Y(Y({},r),{},I({},n,ya[n]))},{});function pn(r){return r instanceof PointerEvent&&r.pointerType==="touch"}var Rh=(function(r){function n(t,e){var a;return ye(this,n),a=Ne(this,n,[t,e]),I(a,"enabled",!0),I(a,"draggedEvents",0),I(a,"downStartTime",null),I(a,"lastMouseX",null),I(a,"lastMouseY",null),I(a,"isMouseDown",!1),I(a,"isMoving",!1),I(a,"isPanningStage",!1),I(a,"movingTimeout",null),I(a,"startCameraState",null),I(a,"clicks",0),I(a,"doubleClickTimeout",null),I(a,"isRightMouseDown",!1),I(a,"startRotationAngle",null),I(a,"startCameraAngle",null),I(a,"currentWheelDirection",0),I(a,"lastWheelAnimationId",0),I(a,"settings",Ah),a.handleRightClick=a.handleRightClick.bind(a),a.handleDown=a.handleDown.bind(a),a.handleUp=a.handleUp.bind(a),a.handleMove=a.handleMove.bind(a),a.handleWheel=a.handleWheel.bind(a),a.handleLeave=a.handleLeave.bind(a),a.handleEnter=a.handleEnter.bind(a),t.addEventListener("contextmenu",a.handleRightClick,{capture:!1}),t.addEventListener("pointerdown",a.handleDown,{capture:!1}),t.addEventListener("wheel",a.handleWheel,{capture:!1,passive:!1}),t.addEventListener("pointerleave",a.handleLeave,{capture:!1}),t.addEventListener("pointerenter",a.handleEnter,{capture:!1}),document.addEventListener("pointermove",a.handleMove,{capture:!1}),document.addEventListener("pointerup",a.handleUp,{capture:!1}),a}return Ge(n,r),xe(n,[{key:"kill",value:function(){var e=this.container;e.removeEventListener("contextmenu",this.handleRightClick),e.removeEventListener("pointerdown",this.handleDown),e.removeEventListener("wheel",this.handleWheel),e.removeEventListener("pointerleave",this.handleLeave),e.removeEventListener("pointerenter",this.handleEnter),document.removeEventListener("pointermove",this.handleMove),document.removeEventListener("pointerup",this.handleUp)}},{key:"handleClick",value:function(e){var a=this;if(this.enabled){if(this.clicks++,this.clicks===2)return this.clicks=0,typeof this.doubleClickTimeout=="number"&&(clearTimeout(this.doubleClickTimeout),this.doubleClickTimeout=null),this.handleDoubleClick(e);setTimeout(function(){a.clicks=0,a.doubleClickTimeout=null},this.settings.doubleClickTimeout),this.draggedEvents<this.settings.draggedEventsTolerance&&this.emit("click",ut(e,this.container))}}},{key:"handleRightClick",value:function(e){this.enabled&&(this.settings.enableCameraMouseRotation&&e.preventDefault(),this.emit("rightClick",ut(e,this.container)))}},{key:"handleDoubleClick",value:function(e){if(this.enabled){e.preventDefault(),e.stopPropagation();var a=ut(e,this.container);if(this.emit("doubleClick",a),!a.sigmaDefaultPrevented){var i=this.renderer.getCamera(),s=i.getBoundedRatio(i.getState().ratio/this.settings.doubleClickZoomingRatio);i.animate(this.renderer.getViewportZoomedState(Xe(e,this.container),s),{easing:"quadraticInOut",duration:this.settings.doubleClickZoomingDuration})}}}},{key:"handleDown",value:function(e){if(!(!this.enabled||pn(e))){if(e.button===0){this.startCameraState=this.renderer.getCamera().getState();var a=Xe(e,this.container),i=a.x,s=a.y;this.lastMouseX=i,this.lastMouseY=s,this.draggedEvents=0,this.downStartTime=Date.now(),this.isMouseDown=!0}if(e.button===2&&this.settings.enableCameraMouseRotation){var o=Xe(e,this.container),l=o.x,u=o.y,d=this.container.offsetWidth/2,c=this.container.offsetHeight/2;this.startRotationAngle=Math.atan2(u-c,l-d),this.startCameraAngle=this.renderer.getCamera().getState().angle,this.isRightMouseDown=!0}this.emit("mousedown",ut(e,this.container))}}},{key:"handleUp",value:function(e){var a=this;if(!(!this.enabled||pn(e)||!this.isMouseDown&&!this.isRightMouseDown)){if(this.isRightMouseDown){this.isRightMouseDown=!1,this.startRotationAngle=null,this.startCameraAngle=null,this.emit("mouseup",ut(e,this.container));return}var i=this.renderer.getCamera();this.isMouseDown=!1,this.isPanningStage&&(this.isPanningStage=!1,this.renderer._setPanning(!1)),typeof this.movingTimeout=="number"&&(clearTimeout(this.movingTimeout),this.movingTimeout=null);var s=Xe(e,this.container),o=s.x,l=s.y,u=i.getState(),d=i.getPreviousState();this.isMoving?i.animate({x:u.x+this.settings.inertiaRatio*(u.x-d.x),y:u.y+this.settings.inertiaRatio*(u.y-d.y)},{duration:this.settings.inertiaDuration,easing:"quadraticOut"}):(this.lastMouseX!==o||this.lastMouseY!==l)&&i.setState({x:u.x,y:u.y}),this.isMoving=!1,setTimeout(function(){var c=a.draggedEvents>0;a.draggedEvents=0;var h=a.renderer.getSetting("hideEdgesOnMove")||a.renderer.getSetting("hideLabelsOnMove");c&&h&&a.renderer.refresh()},0),this.emit("mouseup",ut(e,this.container)),(e.target===this.container||e.composedPath()[0]===this.container)&&this.handleClick(e)}}},{key:"handleMove",value:function(e){var a=this;if(!(!this.enabled||pn(e))){var i=ut(e,this.container);if(this.emit("mousemovebody",i),(e.target===this.container||e.composedPath()[0]===this.container)&&this.emit("mousemove",i),this.isMouseDown&&this.draggedEvents++,!i.sigmaDefaultPrevented){if(this.isMouseDown){this.isMoving=!0,typeof this.movingTimeout=="number"&&clearTimeout(this.movingTimeout),this.movingTimeout=window.setTimeout(function(){a.movingTimeout=null,a.isMoving=!1},this.settings.dragTimeout);var s=this.renderer.getCamera(),o=Xe(e,this.container),l=o.x,u=o.y,d=this.renderer.viewportToFramedGraph({x:this.lastMouseX,y:this.lastMouseY}),c=this.renderer.viewportToFramedGraph({x:l,y:u}),h=d.x-c.x,g=d.y-c.y,p=s.getState(),b=p.x+h,m=p.y+g;this.isPanningStage||(this.isPanningStage=!0,this.renderer._setPanning(!0)),s.setState({x:b,y:m}),this.lastMouseX=l,this.lastMouseY=u,e.preventDefault(),e.stopPropagation()}if(this.isRightMouseDown){var f=Xe(e,this.container),y=f.x,x=f.y,v=this.container.offsetWidth/2,_=this.container.offsetHeight/2,T=Math.atan2(x-_,y-v),w=T-this.startRotationAngle,E=this.renderer.getCamera();E.setState({angle:this.startCameraAngle+w}),e.preventDefault(),e.stopPropagation()}}}}},{key:"handleLeave",value:function(e){pn(e)||this.emit("mouseleave",ut(e,this.container))}},{key:"handleEnter",value:function(e){pn(e)||this.emit("mouseenter",ut(e,this.container))}},{key:"handleWheel",value:function(e){var a=this,i=this.renderer.getCamera();if(!(!this.enabled||!i.enabledZooming)){var s=Sh(e,this.container);if(this.emit("wheel",s),!s.sigmaDefaultPrevented){var o=this.settings.gestureTarget;if(o!=="page"){if(o==="shared"&&!e.ctrlKey&&!e.metaKey){this.renderer._showGestureHint("wheel");return}var l=ms(e);if(l){e.preventDefault(),e.stopPropagation();var u=i.getState().ratio,d=l>0?1/this.settings.zoomingRatio:this.settings.zoomingRatio,c=i.getBoundedRatio(u*d),h=l>0?1:-1,g=Date.now();if(u!==c&&!(this.currentWheelDirection===h&&this.lastWheelTriggerTime&&g-this.lastWheelTriggerTime<this.settings.zoomDuration/5)){var p=++this.lastWheelAnimationId;i.animate(this.renderer.getViewportZoomedState(Xe(e,this.container),c),{easing:"quadraticOut",duration:this.settings.zoomDuration}).then(function(){a.lastWheelAnimationId===p&&(a.currentWheelDirection=0)}),this.currentWheelDirection=h,this.lastWheelTriggerTime=g}}}}}}},{key:"setSettings",value:function(e){this.settings=e}}])})(bs),Dh=["dragTimeout","gestureTarget","inertiaDuration","inertiaRatio","doubleClickTimeout","doubleClickZoomingRatio","doubleClickZoomingDuration","tapMoveTolerance"],Ch=Dh.reduce(function(r,n){return Y(Y({},r),{},I({},n,ya[n]))},{}),kh=(function(r){function n(t,e){var a;return ye(this,n),a=Ne(this,n,[t,e]),I(a,"enabled",!0),I(a,"isMoving",!1),I(a,"hasMoved",!1),I(a,"isPanningStage",!1),I(a,"isZoomingStage",!1),I(a,"touchMode",0),I(a,"startTouchesPositions",[]),I(a,"lastTouches",[]),I(a,"lastTap",null),I(a,"settings",Ch),a.handleStart=a.handleStart.bind(a),a.handleLeave=a.handleLeave.bind(a),a.handleMove=a.handleMove.bind(a),t.addEventListener("touchstart",a.handleStart,{capture:!1}),t.addEventListener("touchcancel",a.handleLeave,{capture:!1}),document.addEventListener("touchend",a.handleLeave,{capture:!1,passive:!1}),document.addEventListener("touchmove",a.handleMove,{capture:!1,passive:!1}),a}return Ge(n,r),xe(n,[{key:"kill",value:function(){var e=this.container;e.removeEventListener("touchstart",this.handleStart),e.removeEventListener("touchcancel",this.handleLeave),document.removeEventListener("touchend",this.handleLeave),document.removeEventListener("touchmove",this.handleMove)}},{key:"getDimensions",value:function(){return{width:this.container.offsetWidth,height:this.container.offsetHeight}}},{key:"doesCapture",value:function(e){var a=this.settings.gestureTarget;return a==="graph"?!0:a==="page"?!1:e>=2}},{key:"syncStageFlags",value:function(){var e=this.touchMode===1&&this.hasMoved,a=this.touchMode===2;e!==this.isPanningStage&&(this.isPanningStage=e,this.renderer._setPanning(e)),a!==this.isZoomingStage&&(this.isZoomingStage=a,this.renderer._setZooming(a))}},{key:"handleStart",value:function(e){var a=this;if(this.enabled){var i=Xn(e.touches);if(this.touchMode=i.length,this.startCameraState=this.renderer.getCamera().getState(),this.startTouchesPositions=i.map(function(g){return Xe(g,a.container)}),this.touchMode===2){var s=we(this.startTouchesPositions,2),o=s[0],l=o.x,u=o.y,d=s[1],c=d.x,h=d.y;this.startTouchesAngle=Math.atan2(h-u,c-l),this.startTouchesDistance=Math.sqrt(Math.pow(c-l,2)+Math.pow(h-u,2))}this.syncStageFlags(),this.emit("touchdown",gn(e,this.lastTouches,this.container)),this.lastTouches=i,this.lastTouchesPositions=this.startTouchesPositions,e.cancelable&&(this.doesCapture(e.touches.length)||this.renderer._hasNodeDrag())&&e.preventDefault()}}},{key:"handleLeave",value:function(e){if(!(!this.enabled||!this.startTouchesPositions.length)){switch(e.cancelable&&this.doesCapture(this.touchMode)&&e.preventDefault(),this.movingTimeout&&(this.isMoving=!1,clearTimeout(this.movingTimeout)),this.touchMode){case 2:if(e.touches.length===1){this.handleStart(e);break}case 1:if(this.isMoving){var a=this.renderer.getCamera(),i=a.getState(),s=a.getPreviousState();a.animate({x:i.x+this.settings.inertiaRatio*(i.x-s.x),y:i.y+this.settings.inertiaRatio*(i.y-s.y)},{duration:this.settings.inertiaDuration,easing:"quadraticOut"})}this.hasMoved=!1,this.isMoving=!1,this.touchMode=0;break}if(this.syncStageFlags(),this.emit("touchup",gn(e,this.lastTouches,this.container)),!e.touches.length){var o=Xe(this.lastTouches[0],this.container),l=this.startTouchesPositions[0],u=Math.pow(o.x-l.x,2)+Math.pow(o.y-l.y,2);if(!e.touches.length&&u<Math.pow(this.settings.tapMoveTolerance,2))if(this.lastTap&&Date.now()-this.lastTap.time<this.settings.doubleClickTimeout){var d=gn(e,this.lastTouches,this.container);if(this.emit("doubletap",d),this.lastTap=null,!d.sigmaDefaultPrevented&&this.settings.gestureTarget!=="page"){var c=this.renderer.getCamera(),h=c.getBoundedRatio(c.getState().ratio/this.settings.doubleClickZoomingRatio);c.animate(this.renderer.getViewportZoomedState(o,h),{easing:"quadraticInOut",duration:this.settings.doubleClickZoomingDuration})}}else{var g=gn(e,this.lastTouches,this.container);this.emit("tap",g),this.lastTap={time:Date.now(),position:g.touches[0]||g.previousTouches[0]}}}this.lastTouches=Xn(e.touches),this.startTouchesPositions=[]}}},{key:"handleMove",value:function(e){var a=this;if(!(!this.enabled||!this.startTouchesPositions.length)){var i=this.doesCapture(e.touches.length);i&&e.preventDefault();var s=Xn(e.touches),o=s.map(function(j){return Xe(j,a.container)}),l=this.lastTouches;this.lastTouches=s,this.lastTouchesPositions=o;var u=gn(e,l,this.container);if(this.emit("touchmove",u),!u.sigmaDefaultPrevented&&(this.hasMoved||(this.hasMoved=o.some(function(j,O){var q=a.startTouchesPositions[O];return q&&(j.x!==q.x||j.y!==q.y)})),!!this.hasMoved)){if(!i){this.settings.gestureTarget==="shared"&&this.renderer._showGestureHint("touch");return}this.isMoving=!0,this.syncStageFlags(),this.movingTimeout&&clearTimeout(this.movingTimeout),this.movingTimeout=window.setTimeout(function(){a.isMoving=!1},this.settings.dragTimeout);var d=this.renderer.getCamera(),c=this.startCameraState,h=this.renderer.getSetting("stagePadding");switch(this.touchMode){case 1:{var g=this.renderer.viewportToFramedGraph((this.startTouchesPositions||[])[0]),p=g.x,b=g.y,m=this.renderer.viewportToFramedGraph(o[0]),f=m.x,y=m.y;d.setState({x:c.x+p-f,y:c.y+b-y});break}case 2:{var x={x:.5,y:.5,angle:0,ratio:1},v=o[0],_=v.x,T=v.y,w=o[1],E=w.x,C=w.y,R=Math.atan2(C-T,E-_)-this.startTouchesAngle,G=Math.hypot(C-T,E-_)/this.startTouchesDistance,D=d.getBoundedRatio(c.ratio/G);x.ratio=D,x.angle=c.angle+R;var S=this.getDimensions(),N=this.renderer.viewportToFramedGraph((this.startTouchesPositions||[])[0],{cameraState:c}),z=Math.min(S.width,S.height)-2*h,L=z/S.width,A=z/S.height,F=D/z,P=_-z/2/L,M=T-z/2/A,$=ko({x:P,y:M},x.angle);P=$.x,M=$.y,x.x=N.x-P*F,x.y=N.y+M*F,d.setState(x);break}}}}}},{key:"setSettings",value:function(e){this.settings=e}}])})(bs),Lh=(function(){function r(n,t,e,a){ye(this,r),I(this,"pendingNode",null),I(this,"session",null),this.graph=n,this.viewportToGraph=t,this.setNodesState=e,this.emit=a}return xe(r,[{key:"start",value:function(t,e,a,i,s){var o=a(t),l=!1;if(this.emit("nodeDragStart",{node:t,allDraggedNodes:o,event:e,preventSigmaDefault:function(){l=!0}}),l)return!1;var u=new Map,d=V(o),c;try{for(d.s();!(c=d.n()).done;){var h=c.value;u.set(h,{x:this.graph.getNodeAttribute(h,i),y:this.graph.getNodeAttribute(h,s)})}}catch(g){d.e(g)}finally{d.f()}return this.session={node:t,allNodes:o,startPosition:this.viewportToGraph(e),startNodePositions:u,xAttr:i,yAttr:s},this.setNodesState(o,{isDragged:!0}),!0}},{key:"applyMove",value:function(t,e){var a=this.session,i=a.allNodes,s=a.startNodePositions,o=a.startPosition,l=a.xAttr,u=a.yAttr,d=this.viewportToGraph(t),c={x:d.x-o.x,y:d.y-o.y},h=V(i),g;try{for(h.s();!(g=h.n()).done;){var p=g.value,b=s.get(p);if(!(!b||!this.graph.hasNode(p))){var m={x:b.x+c.x,y:b.y+c.y};e?this.graph.mergeNodeAttributes(p,e(m,p)):(this.graph.setNodeAttribute(p,l,m.x),this.graph.setNodeAttribute(p,u,m.y))}}}catch(f){h.e(f)}finally{h.f()}}},{key:"end",value:function(){if(this.pendingNode=null,!this.session)return null;var t=this.session,e=t.node,a=t.allNodes;return this.setNodesState(a,{isDragged:!1}),this.session=null,{node:e,allNodes:a}}},{key:"removeNode",value:function(t){t===this.pendingNode&&(this.pendingNode=null),this.session&&(this.session.node===t?(this.setNodesState(this.session.allNodes,{isDragged:!1}),this.session=null):this.session.allNodes.includes(t)&&(this.session.allNodes=this.session.allNodes.filter(function(e){return e!==t}),this.session.startNodePositions.delete(t)))}},{key:"clear",value:function(){this.pendingNode=null,this.session=null}}])})();function Di(r,n){return r<n?"".concat(r,"\0").concat(n):"".concat(n,"\0").concat(r)}var Ph=(function(){function r(n,t){ye(this,r),I(this,"groups",new Map),I(this,"edgeToGroupKey",new Map),this.graph=n,this.onGroupChanged=t}return xe(r,[{key:"getGroupKey",value:function(t){return Di(this.graph.source(t),this.graph.target(t))}},{key:"sortGroup",value:function(t,e){var a=this,i=e.split("\0")[0];t.sort(function(s,o){var l=a.graph.source(s)===i||!a.graph.isDirected(s)?0:1,u=a.graph.source(o)===i||!a.graph.isDirected(o)?0:1;return l-u})}},{key:"register",value:function(t){var e=this.getGroupKey(t),a=this.groups.get(e);a||(a=[],this.groups.set(e,a)),a.includes(t)||a.push(t),this.edgeToGroupKey.set(t,e),a.length>1&&this.sortGroup(a,e),this.onGroupChanged(a,a.length)}},{key:"unregister",value:function(t){var e=this.edgeToGroupKey.get(t);if(e){this.edgeToGroupKey.delete(t);var a=this.groups.get(e);if(a){var i=a.indexOf(t);i!==-1&&a.splice(i,1),a.length===0?this.groups.delete(e):this.onGroupChanged(a,a.length)}}}},{key:"getGroup",value:function(t){var e,a=this.edgeToGroupKey.get(t);return a?(e=this.groups.get(a))!==null&&e!==void 0?e:[]:[]}},{key:"getSiblings",value:function(t){return this.getGroup(t).filter(function(e){return e!==t})}},{key:"rebuild",value:function(){var t=this;this.groups.clear(),this.edgeToGroupKey.clear(),this.graph.forEachEdge(function(l,u,d,c){var h=Di(d,c),g=t.groups.get(h);g||(g=[],t.groups.set(h,g)),g.push(l),t.edgeToGroupKey.set(l,h)});var e=V(this.groups),a;try{for(e.s();!(a=e.n()).done;){var i=we(a.value,2),s=i[0],o=i[1];o.length>1&&this.sortGroup(o,s),this.onGroupChanged(o,o.length)}}catch(l){e.e(l)}finally{e.f()}}},{key:"clear",value:function(){this.groups.clear(),this.edgeToGroupKey.clear()}}])})();function Ci(r,n){var t;if(r===!1||r==="extend"||r==="separate")return r;var e=r[n];return e!==void 0?e:(t=r.default)!==null&&t!==void 0?t:!1}function ki(r){return r===!1?!1:r==="extend"||r==="separate"?!0:Object.values(r).some(function(n){return n==="extend"||n==="separate"})}function Li(r){return r==="separate"?!0:r===!1||r==="extend"?!1:r.default==="separate"?!0:Object.values(r).includes("separate")}var Oe={node:{parent:null,eventSuffix:"Node",payloadKey:"node",isEnabled:function(){return!0},writesPickingThisFrame:function(){return!0},setHover:function(n,t,e){return n.setNodeState(t,{isHovered:e})},getCursor:function(n,t){var e;return(e=n.nodeDataCache[t])===null||e===void 0?void 0:e.cursor},isHitValid:function(n,t){var e;return((e=n.nodeDataCache[t])===null||e===void 0?void 0:e.visibility)!=="hidden"}},edge:{parent:null,eventSuffix:"Edge",payloadKey:"edge",isEnabled:function(n){return!!n.settings.enableEdgeEvents},writesPickingThisFrame:function(n){return!!n.settings.enableEdgeEvents},setHover:function(n,t,e){return n.setEdgeState(t,{isHovered:e})},getCursor:function(n,t){var e;return(e=n.edgeDataCache[t])===null||e===void 0?void 0:e.cursor}},nodeLabel:{parent:"node",eventSuffix:"NodeLabel",payloadKey:"node",isEnabled:function(n){return Li(n.settings.nodeLabelEvents)},writesPickingThisFrame:function(n){return ki(n.settings.nodeLabelEvents)},setHover:function(n,t,e){return n.setNodeState(t,{isLabelHovered:e})},getCursor:function(n,t){var e;return(e=n.nodeDataCache[t])===null||e===void 0?void 0:e.labelCursor},resolveForVerb:function(n,t,e){var a=Ci(e.settings.nodeLabelEvents,t);return a===!1?null:a==="extend"?{kind:"node",key:n.key}:n}},edgeLabel:{parent:"edge",eventSuffix:"EdgeLabel",payloadKey:"edge",isEnabled:function(n){return Li(n.settings.edgeLabelEvents)},writesPickingThisFrame:function(n){return ki(n.settings.edgeLabelEvents)},setHover:function(n,t,e){return n.setEdgeState(t,{isLabelHovered:e})},getCursor:function(n,t){var e;return(e=n.edgeDataCache[t])===null||e===void 0?void 0:e.labelCursor},resolveForVerb:function(n,t,e){var a=Ci(e.settings.edgeLabelEvents,t);return a===!1?null:a==="extend"?{kind:"edge",key:n.key}:n}}},Ft=["node","edge","nodeLabel","edgeLabel"];function Ih(){return{lookup:[null],idsByKind:{node:new Map,edge:new Map,nodeLabel:new Map,edgeLabel:new Map},nextId:1}}function Pt(r,n,t){var e;return(e=r.idsByKind[n].get(t))!==null&&e!==void 0?e:0}function Bn(r,n){var t=V(Ft),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;if(a===n||Oe[a].parent===n){var i=V(r.idsByKind[a].values()),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;r.lookup[o]=null}}catch(h){i.e(h)}finally{i.f()}r.idsByKind[a]=new Map}}}catch(h){t.e(h)}finally{t.f()}var l=1,u=V(Ft),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;if(c===n)break;l+=r.idsByKind[c].size}}catch(h){u.e(h)}finally{u.f()}r.nextId=l}function Pi(r,n,t){var e=r.nextId++;return r.idsByKind[n].set(t,e),r.lookup[e]={kind:n,key:t},e}function Ii(r,n,t){for(var e=0,a=Yn(n);e<a.length;e++){var i=a[e],s=r.idsByKind[i].get(t);s!==void 0&&(r.lookup[s]=null,r.idsByKind[i].delete(t))}}function Fh(r,n){var t=V(Ft),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;if(Oe[a].parent!==null){var i=V(r.idsByKind[a].values()),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;r.lookup[o]=null}}catch(_){i.e(_)}finally{i.f()}r.idsByKind[a]=new Map}}}catch(_){t.e(_)}finally{t.f()}r.nextId=1;var l=V(Ft),u;try{for(l.s();!(u=l.n()).done;){var d=u.value;if(Oe[d].parent===null){var c=V(r.idsByKind[d].values()),h;try{for(c.s();!(h=c.n()).done;){var g=h.value;g>=r.nextId&&(r.nextId=g+1)}}catch(_){c.e(_)}finally{c.f()}}}}catch(_){l.e(_)}finally{l.f()}var p=V(Ft),b;try{for(p.s();!(b=p.n()).done;){var m=b.value,f=Oe[m];if(!(f.parent===null||!f.isEnabled(n))){var y=V(r.idsByKind[f.parent].keys()),x;try{for(y.s();!(x=y.n()).done;){var v=x.value;r.idsByKind[m].set(v,r.nextId),r.lookup[r.nextId]={kind:m,key:v},r.nextId++}}catch(_){y.e(_)}finally{y.f()}}}}catch(_){p.e(_)}finally{p.f()}}function Nh(r,n){var t=V(Ft),e;try{for(t.s();!(e=t.n()).done;){var a=e.value,i=r[a],s=n[a];if(i!==s){if(i.size!==s.size)return!1;var o=V(i),l;try{for(o.s();!(l=o.n()).done;){var u=we(l.value,2),d=u[0],c=u[1];if(s.get(d)!==c)return!1}}catch(h){o.e(h)}finally{o.f()}}}}catch(h){t.e(h)}finally{t.f()}return!0}function Fi(r,n,t){Oe[n.kind].setHover(r,n.key,t)}function Gh(r,n){return Oe[n.kind].getCursor(r,n.key)}function _n(r,n){return"".concat(n).concat(Oe[r].eventSuffix)}function Tn(r,n){return Y(Y({},n),{},I({},Oe[r.kind].payloadKey,r.key))}function zh(r,n,t){var e=Oe[n.kind].resolveForVerb;return e?e(n,t,r):n}function Mh(r,n){var t=Oe[n.kind].isHitValid;return t?t(r,n.key):!0}function Yn(r){return Ft.filter(function(n){return n===r||Oe[n].parent===r})}function ys(r,n,t){return n&&(n=zh(r,n,t)),n&&!Mh(r,n)&&(n=null),n}function wr(r,n,t){var e=t==="wheel"?r.stateManager.hovered:r.getHitAtPosition(n);return ys(r,e,t)}function Wh(r,n){return!r||!n?r===n:r.kind===n.kind&&r.key===n.key}function xs(r,n,t){var e={event:t,preventSigmaDefault:function(){return t.preventSigmaDefault()}},a=r.dragManager.session,i=a?{kind:"node",key:a.node}:ys(r,n,"enter"),s=r.stateManager,o=s.hovered;Wh(o,i)||(o&&(Fi(r,o,!1),r.emit(_n(o.kind,"leave"),Tn(o,e))),s.setHovered(i),i&&(Fi(r,i,!0),r.emit(_n(i.kind,"enter"),Tn(i,e))),r.updateContainerCursor())}function Bh(r,n,t,e){e.handleResize=function(){return r.scheduleRefresh()},window.addEventListener("resize",e.handleResize),e.handleMove=function(i){r.hoverResolver.pointerMoved(Rt(i))},e.handleMoveBody=function(i){var s=Rt(i),o=r.dragManager;if(o.pendingNode&&!o.session){var l=r.nodeStyleAnalysis,u=l.xAttribute,d=l.yAttribute,c=r.settings;o.start(o.pendingNode,s,c.getDraggedNodes,u||"x",d||"y"),o.pendingNode=null}o.session&&(o.applyMove(s,r.settings.dragPositionToAttributes),r.emit("nodeDrag",{node:o.session.node,allDraggedNodes:o.session.allNodes,event:s}),s.preventSigmaDefault()),r.emit("moveBody",{event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}})},e.handleLeave=function(i){var s=Rt(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}};r.hoverResolver.pointerLeft(),xs(r,null,s),r.emit("leaveStage",o)},e.handleEnter=function(i){var s=Rt(i);r.emit("enterStage",{event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}})};var a=function(s){return function(o){var l=Rt(o),u={event:l,preventSigmaDefault:function(){return l.preventSigmaDefault()}},d=wr(r,l,s);if(d){r.emit(_n(d.kind,s),Tn(d,u));return}r.emit("".concat(s,"Stage"),u)}};e.handleClick=a("click"),e.handleRightClick=a("rightClick"),e.handleDoubleClick=a("doubleClick"),e.handleWheel=a("wheel"),e.handleDown=function(i){var s=Rt(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}},l=wr(r,s,"down");if(l){l.kind==="node"&&r.settings.enableNodeDrag&&(r.dragManager.pendingNode=l.key),r.emit(_n(l.kind,"down"),Tn(l,o));return}r.emit("downStage",o)},e.handleUp=function(i){var s=Rt(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}},l=r.dragManager.end();l&&r.emit("nodeDragEnd",Y({node:l.node,allDraggedNodes:l.allNodes},o));var u=wr(r,s,"up");if(u){r.emit(_n(u.kind,"up"),Tn(u,o));return}r.emit("upStage",o)},n.on("mousemove",e.handleMove),n.on("mousemovebody",e.handleMoveBody),n.on("click",e.handleClick),n.on("rightClick",e.handleRightClick),n.on("doubleClick",e.handleDoubleClick),n.on("wheel",e.handleWheel),n.on("mousedown",e.handleDown),n.on("mouseup",e.handleUp),n.on("mouseleave",e.handleLeave),n.on("mouseenter",e.handleEnter),t.on("touchdown",e.handleDown),t.on("touchdown",e.handleMove),t.on("touchup",e.handleUp),t.on("touchmove",e.handleMove),t.on("tap",e.handleClick),t.on("doubletap",e.handleDoubleClick),t.on("touchmove",e.handleMoveBody)}function Oh(r,n){var t=r.graph,e=new Set(["x","y","zIndex","type"]);n.eachNodeAttributesUpdatedGraphUpdate=function(a){var i,s=(i=a.hints)===null||i===void 0?void 0:i.attributes,o=!s||s.some(function(l){return e.has(l)});r.refresh({partialGraph:{nodes:t.nodes()},skipIndexation:!o,schedule:!0})},n.eachEdgeAttributesUpdatedGraphUpdate=function(a){var i,s=(i=a.hints)===null||i===void 0?void 0:i.attributes,o=s&&["zIndex","type"].some(function(l){return s?.includes(l)});r.refresh({partialGraph:{edges:t.edges()},skipIndexation:!o,schedule:!0})},n.addNodeGraphUpdate=function(a){r.refresh({partialGraph:{nodes:[a.key]},skipIndexation:!1,schedule:!0})},n.updateNodeGraphUpdate=function(a){r.refresh({partialGraph:{nodes:[a.key]},skipIndexation:!1,schedule:!0})},n.dropNodeGraphUpdate=function(a){r.removeNode(a.key),r.scheduleProcess()},n.addEdgeGraphUpdate=function(a){var i=a.key;r.markNodesDirty([a.source,a.target]),r.edgeGroups.register(i);var s=r.edgeGroups.getSiblings(i);r.refresh({partialGraph:{edges:[i].concat(ce(s))},schedule:!0})},n.updateEdgeGraphUpdate=function(a){r.refresh({partialGraph:{edges:[a.key]},skipIndexation:!1,schedule:!0})},n.dropEdgeGraphUpdate=function(a){var i=a.key;r.markNodesDirty([a.source,a.target]);var s=r.edgeGroups.getSiblings(i);r.edgeGroups.unregister(i),r.removeEdge(i);var o=V(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;r.addEdge(u)}}catch(d){o.e(d)}finally{o.f()}r.scheduleProcess()},n.clearEdgesGraphUpdate=function(){r.clearEdgeState(),r.clearEdgeIndices(),r.refresh({schedule:!0})},n.clearGraphUpdate=function(){r.clearEdgeState(),r.clearNodeState(),r.clearEdgeIndices(),r.clearNodeIndices(),r.refresh({schedule:!0})},t.on("nodeAdded",n.addNodeGraphUpdate),t.on("nodeDropped",n.dropNodeGraphUpdate),t.on("nodeAttributesUpdated",n.updateNodeGraphUpdate),t.on("eachNodeAttributesUpdated",n.eachNodeAttributesUpdatedGraphUpdate),t.on("edgeAdded",n.addEdgeGraphUpdate),t.on("edgeDropped",n.dropEdgeGraphUpdate),t.on("edgeAttributesUpdated",n.updateEdgeGraphUpdate),t.on("eachEdgeAttributesUpdated",n.eachEdgeAttributesUpdatedGraphUpdate),t.on("edgesCleared",n.clearEdgesGraphUpdate),t.on("cleared",n.clearGraphUpdate)}function Uh(r,n){r.removeListener("nodeAdded",n.addNodeGraphUpdate),r.removeListener("nodeDropped",n.dropNodeGraphUpdate),r.removeListener("nodeAttributesUpdated",n.updateNodeGraphUpdate),r.removeListener("eachNodeAttributesUpdated",n.eachNodeAttributesUpdatedGraphUpdate),r.removeListener("edgeAdded",n.addEdgeGraphUpdate),r.removeListener("edgeDropped",n.dropEdgeGraphUpdate),r.removeListener("edgeAttributesUpdated",n.updateEdgeGraphUpdate),r.removeListener("eachEdgeAttributesUpdated",n.eachEdgeAttributesUpdatedGraphUpdate),r.removeListener("edgesCleared",n.clearEdgesGraphUpdate),r.removeListener("cleared",n.clearGraphUpdate)}var jh={x:.5,y:.5,angle:0,ratio:1},Hh=8,$h=.001;function Vh(r){var n=r.coords,t=r.nodeData,e=r.dimensions,a=r.stagePadding,i=r.zoomToSizeRatioFunction,s=r.itemSizesReference,o=r.fitLabels,l=r.nodeLabelBox,u=Object.keys(n);if(!u.length)return r.extent;for(var d=i(1)||1,c=s==="positions",h=e.width,g=e.height,p=r.extent,b=0;b<Hh;b++){for(var m=Yr(p),f={width:p.x[1]-p.x[0]||1,height:p.y[1]-p.y[0]||1},y=kt(jh,e,f,a),x=Ni(y,m({x:0,y:0}),h,g),v=Ni(y,m({x:1,y:0}),h,g),_=Math.hypot(v.x-x.x,v.y-x.y)||1,T=1/0,w=-1/0,E=1/0,C=-1/0,R=0,G=u.length;R<G;R++){var D=u[R],S=t[D],N=S.size/d*(c?_:1),z=-N,L=N,A=-N,F=N;if(o){var P=l(S,N);P&&(P.minX<z&&(z=P.minX),P.maxX>L&&(L=P.maxX),P.minY<A&&(A=P.minY),P.maxY>F&&(F=P.maxY))}var M=n[D],$=M.x,j=M.y;T=Math.min(T,$+z/_),w=Math.max(w,$+L/_),E=Math.min(E,j-F/_),C=Math.max(C,j-A/_)}var O={x:[T,w],y:[E,C]},q=Math.max(O.x[1]-O.x[0],O.y[1]-O.y[0])||1,Z=Math.max(Math.abs(O.x[0]-p.x[0]),Math.abs(O.x[1]-p.x[1]),Math.abs(O.y[0]-p.y[0]),Math.abs(O.y[1]-p.y[1]));if(p=O,Z/q<$h)break}return p}function Ni(r,n,t,e){var a=Sn(r,n);return{x:(1+a.x)*t/2,y:(1-a.y)*e/2}}var qh=typeof navigator<"u"&&/Mac|iP(hone|ad|od)/.test(navigator.platform),Xh=1500,Yh=`.sigma-gesture-hint {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 1em;
  background: #00000066;
  color: #ffffff;
  font-size: 1em;
  pointer-events: none;
  transition: opacity 0.1s;
}`;function Gi(r){var n,t,e=En("style");e.textContent=r,document.head.appendChild(e);var a=((n=(t=e.sheet)===null||t===void 0?void 0:t.cssRules.length)!==null&&n!==void 0?n:0)>0;return e.remove(),a}var Dt=null;function Kh(){return Dt===null&&(Dt=Yh,Gi("@scope {}")&&(Dt=`@scope {
`.concat(Dt,`
}`)),Gi("@layer sigma-gesture-hint {}")&&(Dt=`@layer sigma-gesture-hint {
`.concat(Dt,`
}`))),Dt}var Zh=(function(){function r(n){ye(this,r),I(this,"hideTimeout",null),this.styleElement=En("style"),this.styleElement.textContent=Kh(),n.appendChild(this.styleElement),this.element=En("div",{opacity:"0"},{class:"sigma-gesture-hint"}),n.appendChild(this.element)}return xe(r,[{key:"show",value:function(t,e){var a=this,i=t==="touch"?e.sharedGestureTouchMessage:qh?e.sharedGestureAppleWheelMessage:e.sharedGestureWheelMessage;i&&(this.element.textContent=i,this.element.style.opacity="1",typeof this.hideTimeout=="number"&&clearTimeout(this.hideTimeout),this.hideTimeout=window.setTimeout(function(){a.hideTimeout=null,a.element.style.opacity="0"},Xh))}},{key:"kill",value:function(){typeof this.hideTimeout=="number"&&clearTimeout(this.hideTimeout),this.styleElement.remove(),this.element.remove()}}])})(),Qh=(function(){function r(n){ye(this,r),I(this,"readBuffer",null),I(this,"fence",null),I(this,"result",new Uint8Array(4)),I(this,"generation",0),I(this,"readGeneration",0),I(this,"lastEvent",null),I(this,"active",!1),I(this,"dirty",!1),I(this,"rafId",null),I(this,"killed",!1),this.options=n}return xe(r,[{key:"pointerMoved",value:function(t){this.lastEvent=t,this.active=!0,!this.options.isRenderPending()&&this.request()}},{key:"pointerLeft",value:function(){this.active=!1,this.dirty=!1}},{key:"frameRendered",value:function(){this.request()}},{key:"invalidate",value:function(){this.generation++}},{key:"request",value:function(){if(!(this.killed||!this.active||!this.lastEvent)){if(this.fence){this.dirty=!0;return}this.startRead()}}},{key:"startRead",value:function(){var t=this.options,e=t.gl,a=t.getFrameBuffer,i=t.getPixelRatio,s=t.getDownSizingRatio;this.readGeneration=this.generation;var o=this.lastEvent,l=Lo(e,o.x,o.y,i(),s()),u=we(l,2),d=u[0],c=u[1];this.readBuffer||(this.readBuffer=e.createBuffer()),e.bindFramebuffer(e.FRAMEBUFFER,a()),e.bindBuffer(e.PIXEL_PACK_BUFFER,this.readBuffer),e.bufferData(e.PIXEL_PACK_BUFFER,4,e.STREAM_READ),e.readPixels(d,c,1,1,e.RGBA,e.UNSIGNED_BYTE,0),e.bindBuffer(e.PIXEL_PACK_BUFFER,null),e.bindFramebuffer(e.FRAMEBUFFER,null),this.fence=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0),e.flush(),this.schedulePoll(o)}},{key:"schedulePoll",value:function(t){var e=this;this.rafId=requestAnimationFrame(function(){e.rafId=null,e.poll(t)})}},{key:"poll",value:function(t){var e=this.options,a=e.gl,i=e.onIndex;if(!(this.killed||!this.fence)){var s=a.clientWaitSync(this.fence,0,0);if(s===a.TIMEOUT_EXPIRED){this.schedulePoll(t);return}if(a.deleteSync(this.fence),this.fence=null,s!==a.WAIT_FAILED&&this.readGeneration===this.generation){a.bindBuffer(a.PIXEL_PACK_BUFFER,this.readBuffer),a.getBufferSubData(a.PIXEL_PACK_BUFFER,0,this.result),a.bindBuffer(a.PIXEL_PACK_BUFFER,null);var o=we(this.result,4),l=o[0],u=o[1],d=o[2],c=o[3];this.active&&i(Fo(l,u,d,c),t)}this.dirty&&(this.dirty=!1,this.active&&this.lastEvent&&!this.options.isRenderPending()&&this.startRead())}}},{key:"reset",value:function(){this.rafId!==null&&cancelAnimationFrame(this.rafId),this.rafId=null,this.fence=null,this.readBuffer=null,this.dirty=!1}},{key:"kill",value:function(){this.killed=!0,this.rafId!==null&&cancelAnimationFrame(this.rafId),this.rafId=null;var t=this.options.gl;this.fence&&t.deleteSync(this.fence),this.fence=null,this.readBuffer&&t.deleteBuffer(this.readBuffer),this.readBuffer=null}}])})(),zi=(function(){function r(n,t){ye(this,r),this.key=n,this.size=t}return xe(r,null,[{key:"compare",value:function(t,e){return t.size>e.size?-1:t.size<e.size||t.key>e.key?1:-1}}])})(),On=(function(){function r(){ye(this,r),I(this,"width",0),I(this,"height",0),I(this,"cellSize",0),I(this,"columns",0),I(this,"rows",0),I(this,"cells",{})}return xe(r,[{key:"resizeAndClear",value:function(t,e){this.width=t.width,this.height=t.height,this.cellSize=e,this.columns=Math.ceil(t.width/e),this.rows=Math.ceil(t.height/e),this.cells={}}},{key:"getIndex",value:function(t){var e=Math.floor(t.x/this.cellSize),a=Math.floor(t.y/this.cellSize);return a*this.columns+e}},{key:"add",value:function(t,e,a){var i=new zi(t,e),s=this.getIndex(a),o=this.cells[s];o||(o=[],this.cells[s]=o),o.push(i)}},{key:"organize",value:function(){for(var t in this.cells){var e=this.cells[t];e.sort(zi.compare)}}},{key:"getLabelsToDisplay",value:function(t,e,a){var i=this.cellSize*this.cellSize,s=i/t/t,o=s*e/i,l=Math.ceil(o),u=[];if(a)for(var d=Math.max(0,Math.floor(a.x1/this.cellSize)),c=Math.min(this.columns-1,Math.floor(a.x2/this.cellSize)),h=Math.max(0,Math.floor(a.y1/this.cellSize)),g=Math.min(this.rows-1,Math.floor(a.y2/this.cellSize)),p=h;p<=g;p++)for(var b=d;b<=c;b++){var m=p*this.columns+b,f=this.cells[m];if(f)for(var y=0;y<Math.min(l,f.length);y++)u.push(f[y].key)}else for(var x in this.cells)for(var v=this.cells[x],_=0;_<Math.min(l,v.length);_++)u.push(v[_].key);return u}}])})();function Jh(r){var n=r.graph,t=r.hoveredNode,e=r.highlightedNodes,a=r.displayedNodeLabels,i=new Set,s=new Set(e);t&&s.add(t);var o=V(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;n.hasNode(u)&&n.forEachEdge(u,function(g){i.add(g)})}}catch(g){o.e(g)}finally{o.f()}var d=V(a),c;try{var h=function(){var p=c.value;if(s.has(p))return 1;n.forEachEdge(p,function(b,m,f,y){var x=f===p?y:f;a.has(x)&&i.add(b)})};for(d.s();!(c=d.n()).done;)h()}catch(g){d.e(g)}finally{d.f()}return Array.from(i)}var Ht=150,$t=50,ef={both:0,node:1,label:2},tf={over:0,above:1,below:2,auto:3},Mi=12,nf=3,rf=(function(){function r(n){ye(this,r),I(this,"labelGrid",new On),I(this,"edgeAnchorGrid",new On),I(this,"displayedNodeLabels",new Set),I(this,"displayedEdgeLabels",new Set),I(this,"edgeLabelCandidates",[]),I(this,"renderedNodeLabels",new Set),I(this,"labelSizeCache",new Map),I(this,"framePassPoints",new Float32Array(0)),I(this,"labelsDirty",!0),this.internals=n}return xe(r,[{key:"resetFrame",value:function(){this.displayedNodeLabels=new Set,this.renderedNodeLabels=new Set,this.labelSizeCache.clear()}},{key:"clearEdgeLabels",value:function(){this.displayedEdgeLabels=new Set}},{key:"resetLabelGrid",value:function(){this.labelGrid=new On,this.edgeAnchorGrid=new On}},{key:"processWebGLLabels",value:function(t){for(var e,a=this.internals,i=a.labelProgram,s=a.primitives,o=a.nodeDataCache,l=(s==null||(e=s.nodes)===null||e===void 0||(e=e.label)===null||e===void 0||(e=e.font)===null||e===void 0?void 0:e.family)||"sans-serif",u=new Map,d=0,c=t.length;d<c;d++){var h=t[d],g=o[h];if(!(g.visibility==="hidden"||!g.label)){var p=g.labelFont||l,b=u.get(p);b?b.push(g.label):u.set(p,[g.label])}}var m=V(u),f;try{for(m.s();!(f=m.n()).done;){var y=we(f.value,2),x=y[0],v=y[1],_=Tr(x),T=_.family,w=_.weight,E=_.style,C=i.registerFont(T,w,E);i.ensureGlyphsReady(v,C)}}catch(R){m.e(R)}finally{m.f()}}},{key:"measureNodeLabel",value:function(t){var e,a;if(!t.label)return{width:0,height:0,textHeight:0};var i=this.internals,s=i.labelProgram,o=i.primitives,l=(e=t.labelSize)!==null&&e!==void 0?e:14,u=t.labelFont||(o==null||(a=o.nodes)===null||a===void 0||(a=a.label)===null||a===void 0||(a=a.font)===null||a===void 0?void 0:a.family)||"sans-serif",d="".concat(t.label,"|").concat(l,"|").concat(u);if(this.labelSizeCache.has(d))return this.labelSizeCache.get(d);var c=Tr(u),h=c.family,g=c.weight,p=c.style,b=s.registerFont(h,g,p),m=s.measureLabel(t.label,l,b);return this.labelSizeCache.set(d,m),m}},{key:"nodeLabelBox",value:function(t,e){var a,i,s,o,l;if(t.visibility==="hidden"||t.labelVisibility==="hidden")return null;var u=this.measureNodeLabel(t),d=u.width,c=u.height,h=u.textHeight;if(!d)return null;var g=(a=(i=this.internals.primitives)===null||i===void 0||(i=i.nodes)===null||i===void 0||(i=i.label)===null||i===void 0?void 0:i.margin)!==null&&a!==void 0?a:wn,p=e+g,b=t.labelBackgroundColor?(s=t.labelBackgroundPadding)!==null&&s!==void 0?s:hi:0,m=d/2,f=c/2,y=m+b,x=f+b,v=h/2,_=0,T=0;switch((o=t.labelPosition)!==null&&o!==void 0?o:"right"){case"left":_=-(p+m);break;case"above":T=-(p+v);break;case"below":T=p+v;break;case"over":break;default:_=p+m}var w=(l=t.labelAngle)!==null&&l!==void 0?l:0,E=ko({x:_,y:T},w),C=E.x,R=E.y,G=Math.abs(Math.cos(w)),D=Math.abs(Math.sin(w)),S=G*y+D*x,N=D*y+G*x;return{minX:C-S,maxX:C+S,minY:R-N,maxY:R+N}}},{key:"computeDisplayedNodeLabels",value:function(){var t=this.internals.getCameraState(),e=this.internals.getDimensions(),a=e.width,i=e.height,s=this.internals.viewportToFramedGraph({x:-Ht,y:-$t}),o=this.internals.viewportToFramedGraph({x:a+Ht,y:-$t}),l=this.internals.viewportToFramedGraph({x:-Ht,y:i+$t}),u=this.internals.viewportToFramedGraph({x:a+Ht,y:i+$t}),d=Math.min(s.x,o.x,l.x,u.x),c=Math.max(s.x,o.x,l.x,u.x),h=Math.min(s.y,o.y,l.y,u.y),g=Math.max(s.y,o.y,l.y,u.y),p=kt({x:.5,y:.5,ratio:1,angle:0},{width:a,height:i},this.internals.getGraphDimensions(),this.internals.getStagePadding()),b=function(P){var M=Sn(p,P);return{x:(1+M.x)*a/2,y:(1-M.y)*i/2}},m=b({x:d,y:h}),f=b({x:c,y:h}),y=b({x:d,y:g}),x=b({x:c,y:g}),v={x1:Math.min(m.x,f.x,y.x,x.x),y1:Math.min(m.y,f.y,y.y,x.y),x2:Math.max(m.x,f.x,y.x,x.x),y2:Math.max(m.y,f.y,y.y,x.y)},_=this.internals,T=_.settings,w=_.nodeDataCache,E=_.nodesWithForcedLabels,C=this.labelGrid.getLabelsToDisplay(t.ratio,T.labelDensity,v);oi(C,E);for(var R=0,G=C.length;R<G;R++){var D=C[R],S=w[D];if(!this.displayedNodeLabels.has(D)&&!(S.visibility==="hidden"||S.labelVisibility==="hidden")&&S.label&&!(S.x<d||S.x>c||S.y<h||S.y>g)){var N=this.internals.framedGraphToViewport(S),z=N.x,L=N.y,A=this.internals.scaleSize(S.size);!Lt(S)&&A<T.labelRenderedSizeThreshold||z<-Ht-A||z>a+Ht+A||L<-$t-A||L>i+$t+A||this.displayedNodeLabels.add(D)}}}},{key:"buildFramePassPoints",value:function(){var t=this.internals,e=t.nodeDataCache,a=t.nodeDataTexture;if(!a)return{data:this.framePassPoints,count:0};var i=this.displayedNodeLabels.size*3;this.framePassPoints.length<i&&(this.framePassPoints=new Float32Array(i));var s=this.framePassPoints,o=0,l=V(this.displayedNodeLabels),u;try{for(l.s();!(u=l.n()).done;){var d,c,h=u.value,g=e[h];if(g){var p=a.getIndex(h);p<0||(s[o*3]=p,s[o*3+1]=(d=bn[g.labelPosition||yt.labelPosition])!==null&&d!==void 0?d:0,s[o*3+2]=(c=g.labelAngle)!==null&&c!==void 0?c:0,o++)}}}catch(b){l.e(b)}finally{l.f()}return{data:s,count:o}}},{key:"renderWebGLLabels",value:function(t,e){var a=this.internals,i=a.nodeDataCache,s=a.labelProgram,o=a.primitives,l=a.nodeDataTexture,u=[],d=V(this.displayedNodeLabels),c;try{for(d.s();!(c=d.n()).done;){var h=c.value;if(!this.renderedNodeLabels.has(h)){var g=i[h];e&&g.labelDepth!==e||(this.renderedNodeLabels.add(h),u.push(h))}}}catch(ie){d.e(ie)}finally{d.f()}if(u.length!==0){if(this.labelsDirty){for(var p,b,m,f=0,y=0,x=u.length;y<x;y++){var v=i[u[y]];f+=v.label.length}s.reallocate(f);for(var _=14,T=(p=o==null||(b=o.nodes)===null||b===void 0||(b=b.label)===null||b===void 0?void 0:b.margin)!==null&&p!==void 0?p:wn,w=yt.labelPosition,E=(o==null||(m=o.nodes)===null||m===void 0||(m=m.label)===null||m===void 0||(m=m.font)===null||m===void 0?void 0:m.family)||"sans-serif",C=new Map,R=0,G=0,D=u.length;G<D;G++){var S,N,z,L,A=u[G],F=i[A],P=F.labelFont||E,M=C.get(P);if(M===void 0){var $=Tr(P),j=$.family,O=$.weight,q=$.style;M=s.registerFont(j,O,q),C.set(P,M)}var Z={text:F.label,x:F.x,y:F.y,size:(S=F.labelSize)!==null&&S!==void 0?S:_,color:F.labelColor,nodeSize:F.size,margin:T,position:(N=F.labelPosition)!==null&&N!==void 0?N:w,hidden:!1,forceLabel:Lt(F),type:"default",zIndex:(z=F.zIndex)!==null&&z!==void 0?z:0,parentType:"node",parentKey:A,fontKey:M,labelAngle:(L=F.labelAngle)!==null&&L!==void 0?L:0,nodeIndex:l.getIndex(A)},U=s.processLabel(A,R,Z);R+=U}s.invalidateBuffers()}s.render(t)}}},{key:"renderBackdrops",value:function(t,e){var a=this.internals,i=a.backdropProgram,s=a.nodeDataCache,o=a.nodesWithBackdrop,l=a.attachmentManager,u=a.pixelRatio,d=a.nodeDataTexture,c=[],h=V(o),g;try{for(h.s();!(g=h.n()).done;){var p,b=g.value,m=s[b];if(!(!m||m.visibility==="hidden")&&!(e&&m.depth!==e)){var f=(p=d?.getIndex(b))!==null&&p!==void 0?p:-1;f<0||c.push({key:b,nodeIndex:f})}}}catch(H){h.e(H)}finally{h.f()}if(c.length!==0){i.reallocate(c.length);for(var y=0;y<c.length;y++){var x,v,_,T,w,E,C,R,G=c[y],D=G.key,S=G.nodeIndex,N=s[D],z=this.displayedNodeLabels.has(D),L=z?this.measureNodeLabel(N):{width:0,height:0,textHeight:0},A=L.textHeight,F=L.width,P=L.height,M=0,$=0;if(z&&N.labelAttachment&&l){var j=l.getEntry(D,N.labelAttachment);if(j){var O=N.labelAttachmentPlacement||"below";if(O==="below"||O==="above"){var q=j.height/u;P+=q+Ct,F=Math.max(F,j.width/u),$=O==="below"?(q+Ct)/2:-(q+Ct)/2}else{var Z=j.width/u;F+=Z+Ct,P=Math.max(P,j.height/u),M=O==="right"?(Z+Ct)/2:-(Z+Ct)/2}}}var U=N.backdropColor?It(N.backdropColor):[255,255,255,255],ie=N.backdropShadowColor?It(N.backdropShadowColor):[0,0,0,128],oe=U.map(function(H){return H/255}),de=ie.map(function(H){return H/255}),re=(x=N.backdropShadowBlur)!==null&&x!==void 0?x:12,te=(v=N.backdropPadding)!==null&&v!==void 0?v:6,ne=N.backdropBorderColor?It(N.backdropBorderColor):[0,0,0,0],Re=ne.map(function(H){return H/255}),K=(_=N.backdropBorderWidth)!==null&&_!==void 0?_:0,ee=(T=N.backdropCornerRadius)!==null&&T!==void 0?T:0,B=(w=N.backdropLabelPadding)!==null&&w!==void 0?w:-1,De=B<0?te:B,ve=(E=ef[(C=N.backdropArea)!==null&&C!==void 0?C:"both"])!==null&&E!==void 0?E:0,ge={key:D,nodeIndex:S,label:N.label,labelWidth:F,labelHeight:P,textHeight:A,type:"default",position:N.labelPosition||yt.labelPosition,labelAngle:(R=N.labelAngle)!==null&&R!==void 0?R:0,backdropColor:oe,backdropShadowColor:de,backdropShadowBlur:re,backdropPadding:te,backdropBorderColor:Re,backdropBorderWidth:K,backdropCornerRadius:ee,backdropLabelPadding:De,backdropArea:ve,labelBoxOffset:[M,$]};i.processBackdrop(y,ge)}i.invalidateBuffers(),i.render(t)}}},{key:"renderLabelBackgrounds",value:function(t,e){var a=this.internals,i=a.labelBackgroundProgram,s=a.nodeDataCache,o=a.nodeDataTexture,l=Oe.nodeLabel.writesPickingThisFrame(this.internals),u=[],d=V(this.displayedNodeLabels),c;try{for(d.s();!(c=d.n()).done;){var h=c.value,g=s[h];!g||g.visibility==="hidden"||e&&g.labelDepth!==e||!l&&!g.labelBackgroundColor||u.push(h)}}catch(S){d.e(S)}finally{d.f()}if(u.length!==0){i.reallocate(u.length);for(var p=0;p<u.length;p++){var b,m,f,y,x=u[p],v=s[x],_=(b=o?.getIndex(x))!==null&&b!==void 0?b:-1;if(!(_<0)){var T=this.measureNodeLabel(v),w=T.width,E=T.height,C=T.textHeight,R=Pt(this.internals.pickingState,"nodeLabel",x)||Pt(this.internals.pickingState,"node",x),G=v.labelBackgroundColor?dt(v.labelBackgroundColor):dt("transparent"),D={nodeIndex:_,id:Qn(R),color:G,labelWidth:w,labelHeight:E,textHeight:C,positionMode:(m=bn[v.labelPosition||yt.labelPosition])!==null&&m!==void 0?m:0,labelAngle:(f=v.labelAngle)!==null&&f!==void 0?f:0,padding:(y=v.labelBackgroundPadding)!==null&&y!==void 0?y:hi};i.processLabelBackground(p,D)}}i.invalidateBuffers(),i.render(t)}}},{key:"cacheAttachments",value:function(t){var e=this.internals,a=e.attachmentManager,i=e.pixelRatio,s=e.nodeDataCache,o=e.nodesWithBackdrop,l=e.graph;if(a){var u=V(o),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;if(this.displayedNodeLabels.has(c)){var h=s[c];if(!(!h||h.visibility==="hidden")&&!(t&&h.depth!==t)&&h.labelAttachment){var g=l.getNodeAttributes(c),p=this.measureNodeLabel(h),b=p.width,m=p.height,f={node:c,attributes:g,pixelRatio:i,labelWidth:b,labelHeight:m};a.renderAttachment(c,h.labelAttachment,f)}}}}catch(y){u.e(y)}finally{u.f()}a.regenerateAtlas()}}},{key:"renderAttachments",value:function(t,e){var a=this.internals,i=a.attachmentManager,s=a.attachmentProgram,o=a.nodeDataCache,l=a.nodesWithBackdrop,u=a.pixelRatio,d=a.nodeDataTexture;if(!(!i||!s)){var c=0;s.reallocateAttachments(l.size);var h=V(l),g;try{for(h.s();!(g=h.n()).done;){var p,b,m,f,y=g.value;if(this.displayedNodeLabels.has(y)){var x=o[y];if(!(!x||x.visibility==="hidden")&&!(e&&x.labelDepth!==e)&&x.labelAttachment){var v=i.getEntry(y,x.labelAttachment);if(v){var _=(p=d?.getIndex(y))!==null&&p!==void 0?p:-1;if(!(_<0)){var T=this.measureNodeLabel(x),w=T.width,E=T.height,C=T.textHeight,R=(b=Pd[x.labelAttachmentPlacement||"below"])!==null&&b!==void 0?b:0;s.processAttachment(c,{nodeIndex:_,atlasX:v.x,atlasY:v.y,atlasW:v.width,atlasH:v.height,attachWidth:v.width/u,attachHeight:v.height/u,positionMode:(m=bn[x.labelPosition||yt.labelPosition])!==null&&m!==void 0?m:0,attachmentPlacement:R,labelWidth:w,labelHeight:E,textHeight:C,labelAngle:(f=x.labelAngle)!==null&&f!==void 0?f:0}),c++}}}}}}catch(G){h.e(G)}finally{h.f()}c!==0&&(s.reallocateAttachments(c),i.bindTexture(Ra),s.invalidateBuffers(),s.render(t))}}},{key:"computeDisplayedEdgeLabels",value:function(){var t=this.internals,e=t.graph,a=t.stateManager,i=t.settings,s=t.edgesWithForcedLabels,o=a.getHighlightedNodes(),l=i.edgeLabelAnchors==="allNodes"?new Set(this.edgeAnchorGrid.getLabelsToDisplay(this.internals.getCameraState().ratio,i.labelDensity)):this.displayedNodeLabels,u=a.hovered,d=Jh({graph:e,hoveredNode:u?.kind==="node"?u.key:null,displayedNodeLabels:l,highlightedNodes:o});oi(d,s),this.edgeLabelCandidates=d,this.displayedEdgeLabels=new Set}},{key:"filterEdgeLabelsForDepth",value:function(t){for(var e=this.internals,a=e.graph,i=e.nodeDataCache,s=e.edgeDataCache,o=[],l=new Set,u=0,d=this.edgeLabelCandidates.length;u<d;u++){var c=this.edgeLabelCandidates[u];if(!l.has(c)){l.add(c);var h=a.extremities(c),g=i[h[0]],p=i[h[1]],b=s[c];!b||!g||!p||b.visibility==="hidden"||b.labelVisibility==="hidden"||g.visibility==="hidden"||p.visibility==="hidden"||t&&b.labelDepth!==t||b.label&&o.push(c)}}return o}},{key:"renderEdgeLabels",value:function(t,e){var a=this.internals,i=a.graph,s=a.nodeDataCache,o=a.edgeDataCache,l=a.primitives,u=a.edgeLabelProgram,d=a.nodeDataTexture,c=a.edgeDataTexture;if(u){var h=this.filterEdgeLabelsForDepth(e),g=V(h),p;try{for(g.s();!(p=g.n()).done;){var b=p.value;this.displayedEdgeLabels.add(b)}}catch(Z){g.e(Z)}finally{g.f()}if(h.length!==0){if(this.labelsDirty){var m,f,y=0,x=V(h),v;try{for(x.s();!(v=x.n()).done;){var _=v.value;y+=o[_].label.length}}catch(Z){x.e(Z)}finally{x.f()}u.reallocate(y);var T=(m=l==null||(f=l.edges)===null||f===void 0||(f=f.label)===null||f===void 0?void 0:f.margin)!==null&&m!==void 0?m:5,w="over",E=0,C=V(h),R;try{for(C.s();!(R=C.n()).done;){var G,D,S=R.value,N=i.extremities(S),z=N[0],L=N[1],A=s[z],F=s[L],P=o[S],M=d.getIndex(z),$=d.getIndex(L),j=c.getIndex(S),O={text:P.label,x:(A.x+F.x)/2,y:(A.y+F.y)/2,size:Mi,color:P.labelColor,nodeSize:0,nodeIndex:-1,margin:T,position:(G=P.labelPosition)!==null&&G!==void 0?G:w,hidden:!1,forceLabel:Lt(P),type:"default",zIndex:(D=P.zIndex)!==null&&D!==void 0?D:0,parentType:"edge",parentKey:S,fontKey:"",labelAngle:0,sourceX:A.x,sourceY:A.y,targetX:F.x,targetY:F.y,sourceSize:A.size,targetSize:F.size,sourceShape:A.shape||"circle",targetShape:F.shape||"circle",edgeSize:P.size,offset:0,edgeAttributes:P,sourceNodeIndex:M,targetNodeIndex:$,edgeIndex:j},q=u.processEdgeLabel(S,E,O);E+=q}}catch(Z){C.e(Z)}finally{C.f()}u.invalidateBuffers()}u.render(t)}}}},{key:"renderEdgeLabelBackgrounds",value:function(t,e){var a,i,s=this.internals,o=s.edgeLabelBackgroundProgram,l=s.edgeLabelProgram,u=s.edgeDataCache,d=s.primitives,c=s.edgeDataTexture;if(!(!c||!l||!o)){var h=Oe.edgeLabel.writesPickingThisFrame(this.internals),g=(a=d==null||(i=d.edges)===null||i===void 0||(i=i.label)===null||i===void 0?void 0:i.margin)!==null&&a!==void 0?a:5,p="over",b=this.filterEdgeLabelsForDepth(e),m=[],f=V(b),y;try{for(f.s();!(y=f.n()).done;){var x=y.value;!h&&!u[x].labelBackgroundColor||m.push(x)}}catch(A){f.e(A)}finally{f.f()}if(m.length!==0){o.reallocate(m.length);for(var v=0;v<m.length;v++){var _,T,w,E=m[v],C=u[E],R=C.label,G=l.measureLabelAtlasWidth(R),D=(_=C.labelPosition)!==null&&_!==void 0?_:p,S=typeof D=="string"&&(T=tf[D])!==null&&T!==void 0?T:0,N=Pt(this.internals.pickingState,"edgeLabel",E)||Pt(this.internals.pickingState,"edge",E),z=C.labelBackgroundColor?dt(C.labelBackgroundColor):dt("transparent"),L={edgeIndex:c.getIndex(E),baseFontSize:Mi,totalTextWidth:G,positionMode:S,margin:g,padding:(w=C.labelBackgroundPadding)!==null&&w!==void 0?w:nf,color:z,id:Qn(N),edgeAttributes:C};o.processEdgeLabelBackground(v,E,L)}o.invalidateBuffers(),o.render(t)}}}}])})(),af=(function(){function r(n,t,e,a){ye(this,r),I(this,"nodeStates",new Map),I(this,"edgeStates",new Map),I(this,"hovered",null),I(this,"dirtyNodes",new Set),I(this,"dirtyEdges",new Set),I(this,"graphStateChanged",!1),I(this,"graphStateFlagsDirty",!1),this.scheduleRefresh=n,this.customNodeStateDefaults=t,this.customEdgeStateDefaults=e,this.customGraphStateDefaults=a,this.graphState=Qa(a)}return xe(r,[{key:"getNodeState",value:function(t){t=""+t;var e=this.nodeStates.get(t);return e||(e=Xu(this.customNodeStateDefaults),this.nodeStates.set(t,e)),e}},{key:"getEdgeState",value:function(t){t=""+t;var e=this.edgeStates.get(t);return e||(e=Yu(this.customEdgeStateDefaults),this.edgeStates.set(t,e)),e}},{key:"getGraphState",value:function(){return this.flushGraphStateFlags(),this.graphState}},{key:"getHighlightedNodes",value:function(){var t=new Set,e=V(this.nodeStates),a;try{for(e.s();!(a=e.n()).done;){var i=we(a.value,2),s=i[0],o=i[1];o.isHighlighted&&t.add(s)}}catch(l){e.e(l)}finally{e.f()}return t}},{key:"setNodeState",value:function(t,e){t=""+t;var a=this.getNodeState(t);if(cn(a,e)){var i=Y(Y({},a),e);this.nodeStates.set(t,i),this.dirtyNodes.add(t),this.updateHoveredNodeTracking(t,a,i),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}}},{key:"setEdgeState",value:function(t,e){t=""+t;var a=this.getEdgeState(t);if(cn(a,e)){var i=Y(Y({},a),e);this.edgeStates.set(t,i),this.dirtyEdges.add(t),this.updateHoveredEdgeTracking(t,a,i),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}}},{key:"setGraphState",value:function(t){if(cn(this.graphState,t)){var e=Y(Y({},this.graphState),t);e.isIdle=!e.isPanning&&!e.isZooming&&!e.isDragging,this.graphState=e,this.graphStateChanged=!0,this.scheduleRefresh()}}},{key:"setNodesState",value:function(t,e){var a=!1,i=V(t),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;o=""+o;var l=this.getNodeState(o);if(cn(l,e)){var u=Y(Y({},l),e);this.nodeStates.set(o,u),this.dirtyNodes.add(o),this.updateHoveredNodeTracking(o,l,u),a=!0}}}catch(d){i.e(d)}finally{i.f()}a&&(this.graphStateFlagsDirty=!0,this.scheduleRefresh())}},{key:"setEdgesState",value:function(t,e){var a=!1,i=V(t),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;o=""+o;var l=this.getEdgeState(o);if(cn(l,e)){var u=Y(Y({},l),e);this.edgeStates.set(o,u),this.dirtyEdges.add(o),this.updateHoveredEdgeTracking(o,l,u),a=!0}}}catch(d){i.e(d)}finally{i.f()}a&&(this.graphStateFlagsDirty=!0,this.scheduleRefresh())}},{key:"markNodesDirty",value:function(t){var e=V(t),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;this.dirtyNodes.add(i)}}catch(s){e.e(s)}finally{e.f()}this.scheduleRefresh()}},{key:"removeNode",value:function(t){this.nodeStates.delete(t),this.dirtyNodes.delete(t),this.clearHoveredFor("node",t),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"removeEdge",value:function(t){this.edgeStates.delete(t),this.dirtyEdges.delete(t),this.clearHoveredFor("edge",t),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"pruneNodes",value:function(t){var e=V(this.nodeStates.keys()),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;t(i)||this.removeNode(i)}}catch(s){e.e(s)}finally{e.f()}}},{key:"pruneEdges",value:function(t){var e=V(this.edgeStates.keys()),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;t(i)||this.removeEdge(i)}}catch(s){e.e(s)}finally{e.f()}}},{key:"clearNodes",value:function(){this.nodeStates.clear(),this.dirtyNodes.clear(),this.clearHoveredForKinds(Yn("node")),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"clearEdges",value:function(){this.edgeStates.clear(),this.dirtyEdges.clear(),this.clearHoveredForKinds(Yn("edge")),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"resetGraphState",value:function(){this.graphState=Qa(this.customGraphStateDefaults),this.graphStateChanged=!1,this.graphStateFlagsDirty=!1}},{key:"clearDirtyTracking",value:function(){this.dirtyNodes.clear(),this.dirtyEdges.clear(),this.graphStateChanged=!1}},{key:"setHovered",value:function(t){this.hovered=t}},{key:"clearHoveredFor",value:function(t,e){this.hovered&&this.hovered.key===e&&Yn(t).includes(this.hovered.kind)&&(this.hovered=null)}},{key:"clearHoveredForKinds",value:function(t){this.hovered&&t.includes(this.hovered.kind)&&(this.hovered=null)}},{key:"updateGraphStateFromNodes",value:function(){var t,e=!1,a=!1,i=!1,s=V(this.nodeStates),o;try{for(s.s();!(o=s.n()).done;){var l=we(o.value,2),u=l[1];if(u.isHovered&&(e=!0),u.isHighlighted&&(a=!0),u.isDragged&&(i=!0),e&&a&&i)break}}catch(c){s.e(c)}finally{s.f()}!e&&((t=this.hovered)===null||t===void 0?void 0:t.kind)==="edge"&&(e=!0);var d=!this.graphState.isPanning&&!this.graphState.isZooming&&!i;(this.graphState.hasHovered!==e||this.graphState.hasHighlighted!==a||this.graphState.isDragging!==i||this.graphState.isIdle!==d)&&(this.graphStateChanged=!0),this.graphState=Y(Y({},this.graphState),{},{hasHovered:e,hasHighlighted:a,isDragging:i,isIdle:d})}},{key:"updateGraphStateFromEdges",value:function(){var t,e=((t=this.hovered)===null||t===void 0?void 0:t.kind)==="node";if(!e){var a=V(this.edgeStates),i;try{for(a.s();!(i=a.n()).done;){var s=we(i.value,2),o=s[1];if(o.isHovered){e=!0;break}}}catch(l){a.e(l)}finally{a.f()}}this.graphState.hasHovered!==e&&(this.graphStateChanged=!0),this.graphState=Y(Y({},this.graphState),{},{hasHovered:e})}},{key:"flushGraphStateFlags",value:function(){this.graphStateFlagsDirty&&(this.updateGraphStateFromNodes(),this.updateGraphStateFromEdges(),this.graphStateFlagsDirty=!1)}},{key:"updateHoveredNodeTracking",value:function(t,e,a){var i;if(e.isHovered!==a.isHovered)if(a.isHovered){var s;if(((s=this.hovered)===null||s===void 0?void 0:s.kind)==="node"&&this.hovered.key!==t){var o=this.hovered.key,l=this.getNodeState(o);this.nodeStates.set(o,Y(Y({},l),{},{isHovered:!1})),this.dirtyNodes.add(o)}this.hovered={kind:"node",key:t}}else((i=this.hovered)===null||i===void 0?void 0:i.kind)==="node"&&this.hovered.key===t&&(this.hovered=null)}},{key:"updateHoveredEdgeTracking",value:function(t,e,a){var i;if(e.isHovered!==a.isHovered)if(a.isHovered){var s;if(((s=this.hovered)===null||s===void 0?void 0:s.kind)==="edge"&&this.hovered.key!==t){var o=this.hovered.key,l=this.getEdgeState(o);this.edgeStates.set(o,Y(Y({},l),{},{isHovered:!1})),this.dirtyEdges.add(o)}this.hovered={kind:"edge",key:t}}else((i=this.hovered)===null||i===void 0?void 0:i.kind)==="edge"&&this.hovered.key===t&&(this.hovered=null)}}])})(),Wi=1,Bi=2,Oi=3,Ui=4,of=(function(r){function n(t,e){var a,i,s,o,l,u=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};ye(this,n),l=Ne(this,n),I(l,"nodeReducer",null),I(l,"edgeReducer",null),I(l,"stageCanvas",null),I(l,"mouseLayer",null),I(l,"gestureHint",null),I(l,"extraElements",{}),I(l,"webGLContext",null),I(l,"pickingFrameBuffer",null),I(l,"pickingTexture",null),I(l,"pickingDepthBuffer",null),I(l,"activeListeners",{}),I(l,"nodeVariableEntries",[]),I(l,"edgeVariableEntries",[]),I(l,"edgePathsByName",new Map),I(l,"nodeProgramIndex",{}),I(l,"edgeProgramIndex",{}),I(l,"edgeTextureIndexCache",{}),I(l,"nodeGraphCoords",{}),I(l,"nodeExtent",{x:[0,1],y:[0,1]}),I(l,"matrix",it()),I(l,"invMatrix",it()),I(l,"correctionRatio",1),I(l,"frameId",0),I(l,"customBBox",null),I(l,"gpuTimerExt",void 0),I(l,"activeGpuTimerQuery",null),I(l,"pendingGpuTimerQueries",[]),I(l,"normalizationFunction",Yr({x:[0,1],y:[0,1]})),I(l,"graphToViewportRatio",1),I(l,"pickingState",Ih()),I(l,"prevNodeVisibilities",{}),I(l,"width",0),I(l,"height",0),I(l,"autoRescaleFrozen",!1),I(l,"stylesDeclaration",null),I(l,"resolvedStageStyle",{}),I(l,"renderFrame",null),I(l,"contextLost",!1),I(l,"pendingProcess","full"),I(l,"needToRefreshState",!1),I(l,"checkEdgesEventsFrame",null),I(l,"edgeStyleAnalysis",{dependency:"static",xAttribute:null,yAttribute:null}),I(l,"depthLayers",ce(Xr)),I(l,"customLayerPrograms",new Map),I(l,"nodeShapeSlug",null),I(l,"sdfAtlas",null),I(l,"depthRanges",{nodes:{},edges:{}}),I(l,"nodeBaseDepth",{}),I(l,"edgeBaseDepth",{});var d=u.primitives,c=u.styles,h=u.settings,g=h===void 0?{}:h,p=u.nodeReducer,b=u.edgeReducer,m=u.customNodeState,f=u.customEdgeState,y=u.customGraphState;l.stateManager=new af(function(){return l.scheduleStateRefresh()},m,f,y);var x=d??id;l.stylesDeclaration=c?{nodes:(a=c.nodes)!==null&&a!==void 0?a:mr.nodes,edges:(i=c.edges)!==null&&i!==void 0?i:mr.edges,stage:c.stage}:mr,l.nodeReducer=p??null,l.edgeReducer=b??null;var v=ei(l.stylesDeclaration.nodes);l.nodeReducer&&(v.dependency="graph-state"),l.edgeStyleAnalysis=ei(l.stylesDeclaration.edges),l.edgeReducer&&(l.edgeStyleAnalysis.dependency="graph-state"),l.stylesDeclaration.stage&&(l.resolvedStageStyle=ii(l.stylesDeclaration.stage,l.stateManager.graphState));var _=hd(g);if(_r(_),_.enableNodeDrag){var T=v.xAttribute,w=v.yAttribute;if((!T||!w)&&!_.dragPositionToAttributes)throw new Error('Sigma: `enableNodeDrag` is true but position attribute names could not be inferred from styles. Either use attribute bindings for x/y in your node styles (e.g. `x: { attribute: "x" }`), or provide a `dragPositionToAttributes` setting.')}if(cd(t),!(e instanceof HTMLElement))throw new Error("Sigma: container should be an html element.");l.container=e,l.edgeGroups=new Ph(t,function(F,P){for(var M=0;M<F.length;M++){var $=l.stateManager.getEdgeState(F[M]);$.parallelIndex=M,$.parallelCount=P}});var E=new Lh(t,l.viewportToGraph.bind(l),l.setNodesState.bind(l),function(F,P){return l.emit(F,P)});if(l.depthLayers=(s=x.depthLayers)!==null&&s!==void 0?s:ce(Xr),!(c!=null&&c.nodes)&&!Vr.every(function(F){return l.depthLayers.includes(F)}))throw new Error("Sigma: depthLayers must include ".concat(Vr.join(", ")," for the built-in node styles."));if(!(c!=null&&c.edges)&&!qr.every(function(F){return l.depthLayers.includes(F)}))throw new Error("Sigma: depthLayers must include ".concat(qr.join(", ")," for the built-in edge styles."));l.itemBuckets={nodes:new Si(l.depthLayers),edges:new Si(l.depthLayers)},l.initWebGLContext(),l.mouseLayer=En("div",{position:"absolute",touchAction:"none",userSelect:"none"},{class:"sigma-mouse"}),l.container.appendChild(l.mouseLayer),l.resolvedStageStyle.background&&(l.container.style.backgroundColor=l.resolvedStageStyle.background),l.resolvedStageStyle.cursor&&(l.container.style.cursor=l.resolvedStageStyle.cursor);var C=new vh(l.webGLContext),R=new Ei(l.webGLContext,{channels:1}),G=new yh(l.webGLContext),D=new Ei(l.webGLContext,{channels:4}),S=l.webGLContext,N=new Qh({gl:S,getFrameBuffer:function(){return l.pickingFrameBuffer},getPixelRatio:function(){return l.internals.pixelRatio},getDownSizingRatio:function(){return l.internals.settings.pickingDownSizingRatio},isRenderPending:function(){return l.renderFrame!==null},onIndex:function(P,M){var $;return xs(l.internals,($=l.pickingState.lookup[P])!==null&&$!==void 0?$:null,M)}}),z=l.initPrograms(x,_),L=x==null||(o=x.nodes)===null||o===void 0?void 0:o.labelAttachments,A=null;return L&&Object.keys(L).length>0&&(A=new ph(S,L,function(){return l.scheduleRender()})),l.internals=Y(Y({nodeDataCache:{},edgeDataCache:{},nodesWithForcedLabels:new Set,nodesWithBackdrop:new Set,edgesWithForcedLabels:new Set,settings:_,primitives:x,pixelRatio:Kr(),graph:t,stateManager:l.stateManager,dragManager:E,hoverResolver:N,nodeStyleAnalysis:v,pickingState:l.pickingState},z),{},{attachmentManager:A,nodeDataTexture:C,nodeFrameTexture:R,edgeDataTexture:G,edgeFrameTexture:D,getDimensions:function(){return l.getDimensions()},getGraphDimensions:function(){return l.getGraphDimensions()},getStagePadding:function(){return l.getStagePadding()},getCameraState:function(){return l.camera.getState()},getHitAtPosition:function(P){return l.getHitAtPosition(P)},setNodeState:function(P,M){return l.setNodeState(P,M)},setEdgeState:function(P,M){return l.setEdgeState(P,M)},updateContainerCursor:function(){return l.updateContainerCursor()},scheduleRefresh:function(){return l.scheduleRefresh()},viewportToFramedGraph:function(P){return l.viewportToFramedGraph(P)},viewportToGraph:function(P){return l.viewportToGraph(P)},framedGraphToViewport:function(P){return l.framedGraphToViewport(P)},scaleSize:function(P){return l.scaleSize(P)},emit:function(P,M){return l.emit(P,M)}}),l.labelRenderer=new rf(l.internals),l.resize(),l.initializeWebGLLabels(),l.camera=new Ri,l.bindCameraHandlers(),l.mouseCaptor=new Rh(l.mouseLayer,l),l.mouseCaptor.setSettings(l.internals.settings),l.touchCaptor=new kh(l.mouseLayer,l),l.touchCaptor.setSettings(l.internals.settings),l.bindEventHandlers(),l.bindGraphHandlers(),l.handleSettingsUpdate(),l.refresh(),l}return Ge(n,r),xe(n,[{key:"initializeWebGLLabels",value:function(){this.sdfAtlas=new Kt,this.sdfAtlas.registerFont({family:"sans-serif",weight:"normal",style:"normal"})}},{key:"resetWebGLTexture",value:function(){var e=this.webGLContext;if(!this.pickingFrameBuffer)return this;var a=Math.ceil(this.width*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio),i=Math.ceil(this.height*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio);e.bindFramebuffer(e.FRAMEBUFFER,this.pickingFrameBuffer),this.pickingTexture&&e.deleteTexture(this.pickingTexture);var s=e.createTexture();s&&(e.bindTexture(e.TEXTURE_2D,s),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,a,i,0,e.RGBA,e.UNSIGNED_BYTE,null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,s,0),this.pickingTexture=s),this.pickingDepthBuffer&&e.deleteRenderbuffer(this.pickingDepthBuffer);var o=e.createRenderbuffer();return o&&(e.bindRenderbuffer(e.RENDERBUFFER,o),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,a,i),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,o),this.pickingDepthBuffer=o),e.bindFramebuffer(e.FRAMEBUFFER,null),this}},{key:"bindCameraHandlers",value:function(){var e=this;return this.activeListeners.camera=function(){e.refreshMatrices(),e.labelRenderer.labelsDirty=!0,e.scheduleRender()},this.activeListeners.cameraAnimationStart=function(a){var i=a.from,s=a.to;i.ratio!==s.ratio&&e.stateManager.setGraphState({isZooming:!0})},this.activeListeners.cameraAnimationEnd=function(){e.stateManager.setGraphState({isZooming:!1})},this.camera.on("updated",this.activeListeners.camera),this.camera.on("animationStart",this.activeListeners.cameraAnimationStart),this.camera.on("animationEnd",this.activeListeners.cameraAnimationEnd),this}},{key:"unbindCameraHandlers",value:function(){return this.camera.removeListener("updated",this.activeListeners.camera),this.camera.removeListener("animationStart",this.activeListeners.cameraAnimationStart),this.camera.removeListener("animationEnd",this.activeListeners.cameraAnimationEnd),this}},{key:"getHitAtPosition",value:function(e){var a;if(this.contextLost)return null;var i=this.webGLContext;i.bindFramebuffer(i.FRAMEBUFFER,this.pickingFrameBuffer);var s=Su(i,this.pickingFrameBuffer,e.x,e.y,this.internals.pixelRatio,this.internals.settings.pickingDownSizingRatio),o=Fo.apply(void 0,ce(s));return(a=this.pickingState.lookup[o])!==null&&a!==void 0?a:null}},{key:"bindEventHandlers",value:function(){return Bh(this.internals,this.mouseCaptor,this.touchCaptor,this.activeListeners),this}},{key:"bindGraphHandlers",value:function(){var e=this;return Oh({graph:this.internals.graph,edgeGroups:this.edgeGroups,updateNode:this.updateNode.bind(this),removeNode:this.removeNode.bind(this),addEdge:this.addEdge.bind(this),updateEdge:this.updateEdge.bind(this),removeEdge:this.removeEdge.bind(this),clearEdgeState:this.clearEdgeState.bind(this),clearNodeState:this.clearNodeState.bind(this),clearEdgeIndices:this.clearEdgeIndices.bind(this),clearNodeIndices:this.clearNodeIndices.bind(this),refresh:this.refresh.bind(this),scheduleProcess:function(){e.pendingProcess="full",e.scheduleRender()},markNodesDirty:function(i){e.internals.nodeStyleAnalysis.dependency==="graph-state"&&e.stateManager.markNodesDirty(i)}},this.activeListeners),this}},{key:"unbindGraphHandlers",value:function(){Uh(this.internals.graph,this.activeListeners)}},{key:"getNodeShapeId",value:function(e){return this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&e.shape&&e.shape in this.internals.nodeShapeMap?this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[e.shape]]:qn(e.shape||"circle")}},{key:"processNodes",value:function(){var e=this,a=this.internals.graph,i=this.internals.settings,s=this.getDimensions(),o=i.autoRescale,l=i.autoRescaleContent,u=this.nodeExtent;if(o===!1){var d=s.width,c=s.height;u={x:[-d/2,d/2],y:[-c/2,c/2]}}else(o!=="once"||!this.autoRescaleFrozen)&&(u=this.computeNodeExtent(),l!=="positions"&&!this.customBBox&&(u=Vh({extent:u,coords:this.nodeGraphCoords,nodeData:this.internals.nodeDataCache,dimensions:s,stagePadding:this.getStagePadding(),zoomToSizeRatioFunction:i.zoomToSizeRatioFunction,itemSizesReference:i.itemSizesReference,fitLabels:l==="labels",nodeLabelBox:function($,j){return e.labelRenderer.nodeLabelBox($,j)}})),o==="once"&&(this.autoRescaleFrozen=!0));this.nodeExtent=u,this.normalizationFunction=Yr(this.customBBox||this.nodeExtent);var h=new Ri,g=kt(h.getState(),s,this.getGraphDimensions(),this.getStagePadding());this.labelRenderer.labelGrid.resizeAndClear(s,i.labelGridCellSize),this.labelRenderer.edgeAnchorGrid.resizeAndClear(s,i.labelGridCellSize);var p=i.renderEdgeLabels&&i.edgeLabelAnchors==="allNodes",b=!1;Bn(this.pickingState,"node");for(var m=a.nodes(),f=0,y=m.length;f<y;f++){var x=m[f],v=this.internals.nodeDataCache[x],_=this.nodeGraphCoords[x];v.x=_.x,v.y=_.y,this.normalizationFunction.applyTo(v),v.visibility!==this.prevNodeVisibilities[x]&&(b=!0),typeof v.label=="string"&&v.visibility!=="hidden"&&v.labelVisibility!=="hidden"&&this.labelRenderer.labelGrid.add(x,v.size,this.framedGraphToViewport(v,{matrix:g})),p&&v.visibility!=="hidden"&&this.labelRenderer.edgeAnchorGrid.add(x,v.size,this.framedGraphToViewport(v,{matrix:g}))}this.labelRenderer.labelGrid.organize(),this.labelRenderer.edgeAnchorGrid.organize(),this.nodeProgram.reallocate(m.length);var T=0;this.depthRanges.nodes={},this.nodeBaseDepth={};var w=this.internals.nodeDataCache,E=V(this.depthLayers),C;try{for(E.s();!(C=E.n()).done;){var R=C.value,G=this.itemBuckets.nodes.getSorted(R,function(M){return w[M].zIndex});if(G.length!==0){this.depthRanges.nodes[R]=[{offset:T,count:G.length}];var D=V(G),S;try{for(D.s();!(S=D.n()).done;){var N=S.value;this.nodeBaseDepth[N]=R,Pi(this.pickingState,"node",N),this.addNodeToProgram(N,T++)}}catch(M){D.e(M)}finally{D.f()}}}}catch(M){E.e(M)}finally{E.f()}this.nodeProgram.invalidateBuffers();for(var z=0,L=m.length;z<L;z++)this.prevNodeVisibilities[m[z]]=this.internals.nodeDataCache[m[z]].visibility;this.labelRenderer.processWebGLLabels(m);var A=V(this.customLayerPrograms.values()),F;try{for(A.s();!(F=A.n()).done;){var P=F.value.program;P.cacheData&&P.cacheData()}}catch(M){A.e(M)}finally{A.f()}return b}},{key:"processEdges",value:function(){var e=this.internals.graph,a=e.edges();this.edgeProgram.reallocate(a.length);var i=0;Bn(this.pickingState,"edge"),this.depthRanges.edges={},this.edgeBaseDepth={};var s=this.internals.edgeDataCache,o=V(this.depthLayers),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=this.itemBuckets.edges.getSorted(u,function(p){return s[p].zIndex});if(d.length!==0){this.depthRanges.edges[u]=[{offset:i,count:d.length}];var c=V(d),h;try{for(c.s();!(h=c.n()).done;){var g=h.value;this.edgeBaseDepth[g]=u,Pi(this.pickingState,"edge",g),this.addEdgeToProgram(g,i++)}}catch(p){c.e(p)}finally{c.f()}}}}catch(p){o.e(p)}finally{o.f()}this.edgeProgram.invalidateBuffers()}},{key:"updateNodeDepthRanges",value:function(e,a,i){var s=this.nodeProgramIndex[e];s!==void 0&&(ui(this.depthRanges.nodes,a,s),di(this.depthRanges.nodes,i,s))}},{key:"updateEdgeDepthRanges",value:function(e,a,i){var s=this.edgeProgramIndex[e];s!==void 0&&(ui(this.depthRanges.edges,a,s),di(this.depthRanges.edges,i,s))}},{key:"handleSettingsUpdate",value:function(){var e=this,a=this.internals.settings;return this.camera.minRatio=a.minCameraRatio,this.camera.maxRatio=a.maxCameraRatio,this.camera.enabledZooming=a.enableCameraZooming,this.camera.enabledPanning=a.enableCameraPanning,this.camera.enabledRotation=a.enableCameraRotation,a.cameraPanBoundaries?this.camera.constrainState=function(i){return e.cleanCameraState(i,a.cameraPanBoundaries&&_e(a.cameraPanBoundaries)==="object"?a.cameraPanBoundaries:{})}:this.camera.constrainState=null,this.camera.setState(this.camera.getState()),this.mouseLayer.style.touchAction=a.gestureTarget==="graph"?"none":a.gestureTarget==="shared"?"pan-x pan-y":"auto",a.gestureTarget!=="shared"&&this.gestureHint&&(this.gestureHint.kill(),this.gestureHint=null),this.mouseCaptor.setSettings(this.internals.settings),this.touchCaptor.setSettings(this.internals.settings),this}},{key:"cleanCameraState",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=a.tolerance,s=i===void 0?0:i,o=a.boundaries,l=Y({},e),u=o||this.nodeExtent,d=we(u.x,2),c=d[0],h=d[1],g=we(u.y,2),p=g[0],b=g[1],m=[this.graphToViewport({x:c,y:p},{cameraState:e}),this.graphToViewport({x:h,y:p},{cameraState:e}),this.graphToViewport({x:c,y:b},{cameraState:e}),this.graphToViewport({x:h,y:b},{cameraState:e})],f=1/0,y=-1/0,x=1/0,v=-1/0;m.forEach(function(N){var z=N.x,L=N.y;f=Math.min(f,z),y=Math.max(y,z),x=Math.min(x,L),v=Math.max(v,L)});var _=y-f,T=v-x,w=this.getDimensions(),E=w.width,C=w.height,R=0,G=0;if(_>=E?y<E-s?R=y-(E-s):f>s&&(R=f-s):y>E+s?R=y-(E+s):f<-s&&(R=f+s),T>=C?v<C-s?G=v-(C-s):x>s&&(G=x-s):v>C+s?G=v-(C+s):x<-s&&(G=x+s),R||G){var D=this.viewportToFramedGraph({x:0,y:0},{cameraState:e}),S=this.viewportToFramedGraph({x:R,y:G},{cameraState:e});R=S.x-D.x,G=S.y-D.y,l.x+=R,l.y+=G}return l}},{key:"refreshMatrices",value:function(){var e=this.camera.getState(),a=this.getDimensions(),i=this.getGraphDimensions(),s=this.getStagePadding();this.matrix=kt(e,a,i,s),this.invMatrix=kt(e,a,i,s,!0),this.correctionRatio=bu(this.matrix,e,a),this.graphToViewportRatio=this.getGraphToViewportRatio()}},{key:"processData",value:function(){var e;this.emit("beforeProcess"),(e=this.internals.attachmentManager)===null||e===void 0||e.clear();var a=Y({},this.pickingState.idsByKind),i=this.processNodes();(this.pendingProcess==="full"||i)&&this.processEdges(),Fh(this.pickingState,this.internals),Nh(a,this.pickingState.idsByKind)||this.internals.hoverResolver.invalidate(),this.pendingProcess="none",this.emit("afterProcess")}},{key:"render",value:function(){var e=this;if(this.contextLost)return this;this.emit("beforeRender");var a=function(){return e.internals.hoverResolver.frameRendered(),e.emit("afterRender"),e};if(this.renderFrame&&(cancelAnimationFrame(this.renderFrame),this.renderFrame=null),this.resize(),(this.pendingProcess!=="none"||this.needToRefreshState)&&(this.labelRenderer.labelsDirty=!0),this.pendingProcess!=="none"&&this.processData(),this.needToRefreshState&&this.refreshState(),this.needToRefreshState=!1,this.stateManager.clearDirtyTracking(),this.pendingProcess!=="none"&&this.processData(),this.clear(),this.resetWebGLTexture(),!this.internals.graph.order)return a();var i=this.mouseCaptor,s=this.camera.isAnimating()||i.isMoving||i.draggedEvents||i.currentWheelDirection;if(this.refreshMatrices(),this.frameId++,this.internals.settings.renderEdgeLabels&&!this.internals.edgeLabelProgram){var o=this.createEdgeLabelPrograms(),l=o.labelProgram,u=o.labelBackgroundProgram;this.internals.edgeLabelProgram=l,this.internals.edgeLabelBackgroundProgram=u}var d=this.internals.settings.DEBUG_logRenderStats?this.getDebugPrograms():null;d&&d.forEach(function(Z){return Z.resetDebugStats()}),this.internals.settings.DEBUG_gpuTimerQueries&&this.beginGpuTimerQuery(),this.internals.nodeFrameTexture.ensureCapacity(this.internals.nodeDataTexture.getCapacity()),this.internals.edgeFrameTexture.ensureCapacity(this.internals.edgeDataTexture.getCapacity());var c=this.getRenderParams(),h=Oe.edge.writesPickingThisFrame(this.internals)?c:Y(Y({},c),{},{pickingFrameBuffer:null});this.labelRenderer.resetFrame();var g=this.webGLContext,p=Math.ceil(this.width*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio),b=Math.ceil(this.height*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio);if(g.bindFramebuffer(g.FRAMEBUFFER,this.pickingFrameBuffer),g.viewport(0,0,p,b),g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT),g.bindFramebuffer(g.FRAMEBUFFER,null),g.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio),g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT),this.internals.nodeDataTexture.upload(),this.internals.edgeDataTexture.upload(),this.nodeProgram.uploadLayerTexture(),this.edgeProgram.uploadAttributeTexture(),this.emit("afterTexturesUpload"),this.internals.nodeDataTexture.bind(Oi),this.internals.edgeDataTexture.bind(Ui),this.edgeFramePass.run(c,this.internals.edgeFrameTexture,this.internals.edgeDataTexture.getHighWaterMark(),this.edgeProgram.getAttributeTexture(),this.nodeProgram.getAttributeTexture()),this.internals.edgeFrameTexture.bind(Wi),this.internals.settings.renderLabels){this.labelRenderer.computeDisplayedNodeLabels();var m=this.labelRenderer.buildFramePassPoints(),f=m.data,y=m.count;this.nodeFramePass.run(f,y,this.internals.nodeFrameTexture,c,this.nodeProgram.getAttributeTexture()),this.internals.nodeFrameTexture.bind(Bi)}this.internals.settings.renderEdgeLabels&&this.labelRenderer.computeDisplayedEdgeLabels();var x=V(this.customLayerPrograms.values()),v;try{for(x.s();!(v=x.n()).done;){var _=v.value.program;_.preRender&&_.preRender(c)}}catch(Z){x.e(Z)}finally{x.f()}g.bindFramebuffer(g.FRAMEBUFFER,null),g.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio),g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);var T=!this.internals.settings.hideLabelsOnMove||!s,w=V(this.depthLayers),E;try{for(w.s();!(E=w.n()).done;){var C=E.value,R=V(this.customLayerPrograms.values()),G;try{for(R.s();!(G=R.n()).done;){var D=G.value;D.depth===C&&D.program.render(c)}}catch(Z){R.e(Z)}finally{R.f()}var S=this.depthRanges.edges[C];if(S&&(!this.internals.settings.hideEdgesOnMove||!s)){var N=V(S),z;try{for(N.s();!(z=N.n()).done;){var L=z.value,A=L.offset,F=L.count;F>0&&this.edgeProgram.render(h,A,F)}}catch(Z){N.e(Z)}finally{N.f()}}this.internals.settings.renderEdgeLabels&&T&&(this.labelRenderer.renderEdgeLabelBackgrounds(Oe.edgeLabel.writesPickingThisFrame(this.internals)?c:Y(Y({},c),{},{pickingFrameBuffer:null}),C),this.labelRenderer.renderEdgeLabels(c,C)),this.labelRenderer.cacheAttachments(C),this.labelRenderer.renderBackdrops(Y(Y({},c),{},{pickingFrameBuffer:null}),C);var P=this.depthRanges.nodes[C];if(P){var M=V(P),$;try{for(M.s();!($=M.n()).done;){var j=$.value,O=j.offset,q=j.count;q>0&&this.nodeProgram.render(c,O,q)}}catch(Z){M.e(Z)}finally{M.f()}}T&&(this.labelRenderer.renderAttachments(Y(Y({},c),{},{pickingFrameBuffer:null}),C),this.labelRenderer.renderLabelBackgrounds(Oe.nodeLabel.writesPickingThisFrame(this.internals)?c:Y(Y({},c),{},{pickingFrameBuffer:null}),C),this.internals.settings.renderLabels&&this.labelRenderer.renderWebGLLabels(c,C))}}catch(Z){w.e(Z)}finally{w.f()}return this.labelRenderer.labelsDirty=!1,this.internals.settings.DEBUG_displayPickingLayer&&(g.bindFramebuffer(g.READ_FRAMEBUFFER,this.pickingFrameBuffer),g.bindFramebuffer(g.DRAW_FRAMEBUFFER,null),g.blitFramebuffer(0,0,p,b,0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio,g.COLOR_BUFFER_BIT,g.NEAREST)),this.internals.settings.DEBUG_gpuTimerQueries&&this.endGpuTimerQuery(),this.pollGpuTimerQueries(),d&&this.logRenderStats(d),a()}},{key:"getDebugPrograms",value:function(){return[this.nodeProgram,this.edgeProgram,this.internals.labelProgram,this.internals.edgeLabelProgram,this.internals.edgeLabelBackgroundProgram,this.internals.backdropProgram,this.internals.labelBackgroundProgram,this.internals.attachmentProgram].filter(function(e){return e!==null})}},{key:"logRenderStats",value:function(e){var a={},i=V(e),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;a[o.constructor.name]=Y({},o.debugStats)}}catch(l){i.e(l)}finally{i.f()}console.log("[sigma] DEBUG_logRenderStats: frame #".concat(this.frameId)),console.table(a)}},{key:"getGpuTimerExtension",value:function(){return this.gpuTimerExt===void 0&&(this.gpuTimerExt=this.webGLContext.getExtension("EXT_disjoint_timer_query_webgl2"),this.gpuTimerExt||console.warn("Sigma: DEBUG_gpuTimerQueries is enabled, but this browser/driver doesn't support EXT_disjoint_timer_query_webgl2.")),this.gpuTimerExt}},{key:"beginGpuTimerQuery",value:function(){var e=this.getGpuTimerExtension();if(e){var a=this.webGLContext,i=a.createQuery();i&&(a.beginQuery(e.TIME_ELAPSED_EXT,i),this.activeGpuTimerQuery=i)}}},{key:"endGpuTimerQuery",value:function(){!this.gpuTimerExt||!this.activeGpuTimerQuery||(this.webGLContext.endQuery(this.gpuTimerExt.TIME_ELAPSED_EXT),this.pendingGpuTimerQueries.push({query:this.activeGpuTimerQuery,frameId:this.frameId}),this.activeGpuTimerQuery=null)}},{key:"pollGpuTimerQueries",value:function(){if(this.pendingGpuTimerQueries.length!==0){var e=this.webGLContext,a=this.gpuTimerExt;if(!a){this.pendingGpuTimerQueries.forEach(function(c){var h=c.query;return e.deleteQuery(h)}),this.pendingGpuTimerQueries=[];return}var i=e.getParameter(a.GPU_DISJOINT_EXT),s=[],o=V(this.pendingGpuTimerQueries),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;if(!e.getQueryParameter(u.query,e.QUERY_RESULT_AVAILABLE)){s.push(u);continue}if(!i){var d=e.getQueryParameter(u.query,e.QUERY_RESULT);console.log("[sigma] DEBUG_gpuTimerQueries: frame #".concat(u.frameId," GPU time = ").concat((d/1e6).toFixed(2),"ms"))}e.deleteQuery(u.query)}}catch(c){o.e(c)}finally{o.f()}this.pendingGpuTimerQueries=s}}},{key:"postEvaluateNode",value:function(e,a,i){var s=e;s.x===void 0&&(s.x=a.x),s.y===void 0&&(s.y=a.y),e.highlighted=i.isHighlighted;for(var o=0,l=this.nodeVariableEntries.length;o<l;o++){var u,d,c=we(this.nodeVariableEntries[o],2),h=c[0],g=c[1];s[h]=(u=(d=s[h])!==null&&d!==void 0?d:a[h])!==null&&u!==void 0?u:g.default}}},{key:"addNode",value:function(e){var a=this.internals.graph.getNodeAttributes(e),i=this.stateManager.getNodeState(e),s=this.internals.nodeDataCache[e]||{};if(ri(this.stylesDeclaration.nodes,a,i,this.stateManager.graphState,this.internals.graph,s),this.postEvaluateNode(s,a,i),this.nodeReducer){var o=this.nodeReducer(e,s,a,i,this.stateManager.graphState,this.internals.graph);s=Y(Y({},s),o)}if(typeof s.x!="number"||typeof s.y!="number")throw new Error('Sigma: could not find a valid position (x, y) for node "'.concat(e,'". ')+"Provide coordinates via node attributes, styles, or a nodeReducer.");this.internals.nodeShapeMap?(!s.shape||!(s.shape in this.internals.nodeShapeMap))&&(s.shape=Object.keys(this.internals.nodeShapeMap)[0]):this.nodeShapeSlug&&(s.shape=this.nodeShapeSlug),this.internals.nodeDataCache[e]=s,this.nodeGraphCoords[e]={x:s.x,y:s.y},Ut(this.internals.nodesWithForcedLabels,e,Lt(s)),Ut(this.internals.nodesWithBackdrop,e,li(s)),this.itemBuckets.nodes.set(e,s.depth)}},{key:"updateNode",value:function(e){this.addNode(e);var a=this.internals.nodeDataCache[e];this.normalizationFunction.applyTo(a)}},{key:"removeNode",value:function(e){Ii(this.pickingState,"node",e),this.itemBuckets.nodes.remove(e),delete this.internals.nodeDataCache[e],delete this.nodeGraphCoords[e],delete this.nodeProgramIndex[e],this.internals.nodeDataTexture.free(e),this.internals.dragManager.removeNode(e),this.stateManager.removeNode(e),this.internals.nodesWithForcedLabels.delete(e),this.internals.nodesWithBackdrop.delete(e)}},{key:"postEvaluateEdge",value:function(e,a){for(var i=e,s=0,o=this.edgeVariableEntries.length;s<o;s++){var l,u,d=we(this.edgeVariableEntries[s],2),c=d[0],h=d[1];i[c]=(l=(u=i[c])!==null&&u!==void 0?u:a[c])!==null&&l!==void 0?l:h.default}}},{key:"applyEdgeSpread",value:function(e,a,i){var s;if(!(i.parallelCount<=1)){var o=this.internals.graph.source(e),l=this.internals.graph.target(e),u=o===l,d=u?a.selfLoopPath||a.path:a.parallelPath||a.path,c=d?this.edgePathsByName.get(d):void 0;if(c!=null&&c.spread){var h=(s=a.parallelSpread)!==null&&s!==void 0?s:.25,g=c.spread.compute(i.parallelIndex,i.parallelCount,h);!u&&this.internals.graph.isDirected(e)&&o>l&&(g=-g),a[c.spread.variable]=g}}}},{key:"addEdge",value:function(e){var a=this.internals.graph.getEdgeAttributes(e),i=this.stateManager.getEdgeState(e),s={};if(ai(this.stylesDeclaration.edges,a,i,this.stateManager.graphState,this.internals.graph,s),this.postEvaluateEdge(s,a),this.edgeReducer){var o=this.edgeReducer(e,s,a,i,this.stateManager.graphState,this.internals.graph);s=Y(Y({},s),o)}this.applyEdgeSpread(e,s,i),this.internals.edgeDataCache[e]=s,Ut(this.internals.edgesWithForcedLabels,e,Lt(s)),this.itemBuckets.edges.set(e,s.depth)}},{key:"updateEdge",value:function(e){this.addEdge(e)}},{key:"removeEdge",value:function(e){this.itemBuckets.edges.remove(e),delete this.internals.edgeDataCache[e],delete this.edgeProgramIndex[e],delete this.edgeTextureIndexCache[e],this.internals.edgeDataTexture.free(e),Ii(this.pickingState,"edge",e),this.stateManager.removeEdge(e),this.internals.edgesWithForcedLabels.delete(e)}},{key:"clearNodeIndices",value:function(){var e;this.labelRenderer.resetLabelGrid(),this.autoRescaleFrozen||(this.nodeExtent={x:[0,1],y:[0,1]}),this.internals.nodeDataCache={},this.nodeGraphCoords={},this.nodeProgramIndex={},(e=this.internals.nodeDataTexture)===null||e===void 0||e.clear(),this.internals.nodesWithForcedLabels.clear(),this.internals.nodesWithBackdrop.clear(),this.prevNodeVisibilities={},this.itemBuckets.nodes.clearAll(),this.depthRanges.nodes={},this.nodeBaseDepth={}}},{key:"clearEdgeIndices",value:function(){var e;this.internals.edgeDataCache={},this.edgeProgramIndex={},this.edgeTextureIndexCache={},(e=this.internals.edgeDataTexture)===null||e===void 0||e.clear(),this.internals.edgesWithForcedLabels.clear(),this.itemBuckets.edges.clearAll(),this.depthRanges.edges={},this.edgeBaseDepth={},this.edgeGroups.clear()}},{key:"clearIndices",value:function(){this.clearEdgeIndices(),this.clearNodeIndices()}},{key:"clearNodeState",value:function(){this.labelRenderer.resetFrame(),this.internals.nodesWithBackdrop.clear(),this.internals.dragManager.clear(),this.autoRescaleFrozen=!1,this.stateManager.clearNodes(),Bn(this.pickingState,"node")}},{key:"clearEdgeState",value:function(){this.labelRenderer.clearEdgeLabels(),this.stateManager.clearEdges(),Bn(this.pickingState,"edge")}},{key:"clearState",value:function(){this.clearEdgeState(),this.clearNodeState(),this.stateManager.resetGraphState()}},{key:"addNodeToProgram",value:function(e,a){var i,s=this.internals.nodeDataCache[e];this.internals.nodeDataTexture.allocate(e),(i=this.internals.nodeDataTexture).updateNode.apply(i,[e,s.x,s.y,s.size,this.getNodeShapeId(s)].concat(ce(xr(s)),[s.color]));var o=this.internals.nodeDataTexture.getIndex(e);this.nodeProgram.process(Pt(this.pickingState,"node",e),a,s,o),this.nodeProgramIndex[e]=a}},{key:"addEdgeToProgram",value:function(e,a){var i,s,o=this.internals.edgeDataCache[e],l=this.internals.graph.source(e),u=this.internals.graph.target(e),d=this.internals.edgeDataTexture.allocate(e);this.edgeTextureIndexCache[e]=d;var c=l===u,h=!c&&((i=(s=this.stateManager.getEdgeState(e))===null||s===void 0?void 0:s.parallelCount)!==null&&i!==void 0?i:1)>1,g=this.edgeProgram.resolveEdgeIds(o,c,h),p=g.pathId,b=g.headId,m=g.tailId,f=g.headLengthRatio,y=g.tailLengthRatio;this.internals.edgeDataTexture.updateEdge(e,this.internals.nodeDataTexture.getIndex(l),this.internals.nodeDataTexture.getIndex(u),o.size,f,y,p,b,m),this.edgeProgram.process(Pt(this.pickingState,"edge",e),a,this.internals.nodeDataCache[l],this.internals.nodeDataCache[u],o,d),this.edgeProgramIndex[e]=a}},{key:"getRenderParams",value:function(){return{frameId:this.frameId,matrix:this.matrix,invMatrix:this.invMatrix,width:this.width,height:this.height,pixelRatio:this.internals.pixelRatio,zoomRatio:this.camera.ratio,cameraAngle:this.camera.angle,sizeRatio:1/this.scaleSize(),correctionRatio:this.correctionRatio,downSizingRatio:this.internals.settings.pickingDownSizingRatio,minEdgeThickness:this.internals.settings.minEdgeThickness,antiAliasingFeather:this.internals.settings.antiAliasingFeather,nodePickingPadding:this.internals.settings.nodePickingPadding,edgePickingPadding:this.internals.settings.edgePickingPadding,labelPickingPadding:this.internals.settings.labelPickingPadding,nodeDataTextureUnit:Oi,nodeDataTextureWidth:this.internals.nodeDataTexture.getTextureWidth(),nodeFrameTextureUnit:Bi,nodeFrameTextureWidth:this.internals.nodeFrameTexture.getTextureWidth(),edgeDataTextureUnit:Ui,edgeDataTextureWidth:this.internals.edgeDataTexture.getTextureWidth(),edgeFrameTextureUnit:Wi,edgeFrameTextureWidth:this.internals.edgeFrameTexture.getTextureWidth(),pickingFrameBuffer:this.pickingFrameBuffer,labelPixelSnapping:this.internals.settings.labelPixelSnapping?1:0}}},{key:"getStagePadding",value:function(){var e=this.internals.settings,a=e.stagePadding,i=e.autoRescale;return i&&a||0}},{key:"getLayerElement",value:function(e){if(e==="mouse")return this.mouseLayer;var a=this.extraElements[e];if(!a)throw new Error('Sigma: layer "'.concat(e,'" does not exist'));return a}},{key:"initWebGLContext",value:function(){var e=this,a=this.createWebGLContext("stage");this.stageCanvas=this.extraElements.stage,this.webGLContext=a,this.stageCanvas.addEventListener("webglcontextlost",function(i){e.webGLContext&&(i.preventDefault(),e.contextLost=!0,e.renderFrame&&(cancelAnimationFrame(e.renderFrame),e.renderFrame=null),e.gpuTimerExt=void 0,e.activeGpuTimerQuery=null,e.pendingGpuTimerQueries=[],e.emit("webglContextLost"))}),this.stageCanvas.addEventListener("webglcontextrestored",function(){requestAnimationFrame(function(){e.webGLContext&&!e.webGLContext.isContextLost()&&e.restoreWebGLContext()})}),this.initPickingFramebuffer()}},{key:"initPickingFramebuffer",value:function(){var e=this.webGLContext,a=e.createFramebuffer();if(!a)throw new Error("Sigma: cannot create picking frame buffer");e.bindFramebuffer(e.FRAMEBUFFER,a);var i=e.createTexture();if(!i)throw new Error("Sigma: cannot create picking texture");e.bindTexture(e.TEXTURE_2D,i),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,i,0);var s=e.createRenderbuffer();if(!s)throw new Error("Sigma: cannot create picking depth buffer");if(e.bindRenderbuffer(e.RENDERBUFFER,s),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,1,1),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,s),e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE)throw new Error("Sigma: picking framebuffer is not complete");e.bindFramebuffer(e.FRAMEBUFFER,null),this.pickingFrameBuffer=a,this.pickingTexture=i,this.pickingDepthBuffer=s}},{key:"initPrograms",value:function(e,a){var i=this,s=this.webGLContext,o=ih(s,this.pickingFrameBuffer,i,e?.nodes,a.antialiasNodes),l=o.nodeProgram,u=o.labelProgram,d=o.backdropProgram,c=o.labelBackgroundProgram,h=o.attachmentProgram,g=o.framePass,p=o.shapeSlug,b=o.shapeNameToIndex,m=o.shapeGlobalIds,f=o.variables;this.nodeProgram=l,this.nodeFramePass=g,this.nodeVariableEntries=Object.entries(f),p&&(this.nodeShapeSlug=p);var y=oh(s,this.pickingFrameBuffer,i,e?.edges,a.antialiasEdges,e?.nodes),x=y.edgeProgram,v=y.createLabelPrograms,_=y.framePass,T=y.variables,w=y.paths;return this.createEdgeLabelPrograms=v,this.edgeProgram=x,this.edgeFramePass=_,this.edgeVariableEntries=Object.entries(T),this.edgePathsByName=new Map(w.map(function(E){return[E.name,E]})),{labelProgram:u,edgeLabelProgram:null,edgeLabelBackgroundProgram:null,backdropProgram:d,labelBackgroundProgram:c,attachmentProgram:h,nodeShapeMap:b??null,nodeGlobalShapeIds:m??null}}},{key:"restoreWebGLContext",value:function(){var e,a,i,s,o,l=this.internals;this.initPickingFramebuffer(),(e=l.nodeDataTexture)===null||e===void 0||e.restore(),(a=l.nodeFrameTexture)===null||a===void 0||a.restore(),(i=l.edgeDataTexture)===null||i===void 0||i.restore(),(s=l.edgeFrameTexture)===null||s===void 0||s.restore(),(o=l.attachmentManager)===null||o===void 0||o.restore(),l.hoverResolver.reset(),Object.assign(l,this.initPrograms(l.primitives,l.settings));var u=V(this.customLayerPrograms.values()),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;c.program.kill(),c.program=c.factory(this.webGLContext)}}catch(h){u.e(h)}finally{u.f()}this.contextLost=!1,this.emit("webglContextRestored"),this.refresh()}},{key:"createLayer",value:function(e,a){var i=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};if(this.extraElements[e])throw new Error('Sigma: a layer named "'.concat(e,'" already exists'));var s=En(a,{position:"absolute"},{class:"sigma-".concat(e)});return i.style&&Object.assign(s.style,i.style),this.extraElements[e]=s,"beforeLayer"in i&&i.beforeLayer?this.getLayerElement(i.beforeLayer).before(s):"afterLayer"in i&&i.afterLayer?this.getLayerElement(i.afterLayer).after(s):this.container.appendChild(s),s}},{key:"createCanvas",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.createLayer(e,"canvas",a)}},{key:"createWebGLContext",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=this.createCanvas(e,a);a.hidden&&i.remove();var s=i.getContext("webgl2",Y({preserveDrawingBuffer:!1,antialias:!1,depth:!0},a));if(!s)throw new Error("Sigma: WebGL 2 is not supported by your browser. Please use a modern browser (Chrome 56+, Firefox 51+, Safari 15+, Edge 79+).");return s.blendFunc(s.ONE,s.ONE_MINUS_SRC_ALPHA),s}},{key:"killLayer",value:function(e){if(e==="stage"||e==="mouse")throw new Error('Sigma: cannot kill built-in layer "'.concat(e,'"'));var a=this.extraElements[e];if(!a)throw new Error("Sigma: cannot kill layer ".concat(e,", which does not exist"));return a.remove(),delete this.extraElements[e],this}},{key:"getWebGLContext",value:function(){if(!this.webGLContext)throw new Error("Sigma: WebGL context is not available");return this.webGLContext}},{key:"getNodeDataTexture",value:function(){if(!this.internals.nodeDataTexture)throw new Error("Sigma: node data texture is not available");return this.internals.nodeDataTexture}},{key:"getNormalizationFunction",value:function(){return this.normalizationFunction}},{key:"addCustomLayerProgram",value:function(e,a,i){var s;if(!this.depthLayers.includes(a))throw new Error('Sigma: cannot add custom layer program at depth "'.concat(a,'", ')+"it must be declared in primitives.depthLayers. Current layers: ".concat(this.depthLayers.join(", ")));(s=this.customLayerPrograms.get(e))===null||s===void 0||s.program.kill();var o=i(this.webGLContext);return this.customLayerPrograms.set(e,{depth:a,factory:i,program:o}),o.cacheData&&o.cacheData(),this.scheduleRender(),this}},{key:"removeCustomLayerProgram",value:function(e){var a=this.customLayerPrograms.get(e);return a&&(a.program.kill(),this.customLayerPrograms.delete(e),this.scheduleRender()),this}},{key:"getCamera",value:function(){return this.camera}},{key:"setCamera",value:function(e){return this.camera.cancelAnimation(),this.unbindCameraHandlers(),this.camera=e,this.bindCameraHandlers(),this.scheduleRender(),this}},{key:"getContainer",value:function(){return this.container}},{key:"getGraph",value:function(){return this.internals.graph}},{key:"setGraph",value:function(e){return e===this.internals.graph?this:(this.stateManager.pruneNodes(function(a){return e.hasNode(a)}),this.stateManager.pruneEdges(function(a){return e.hasEdge(a)}),this.unbindGraphHandlers(),this.checkEdgesEventsFrame!==null&&(cancelAnimationFrame(this.checkEdgesEventsFrame),this.checkEdgesEventsFrame=null),this.internals.graph=e,this.autoRescaleFrozen=!1,this.bindGraphHandlers(),this.refresh(),this)}},{key:"getMouseCaptor",value:function(){return this.mouseCaptor}},{key:"getTouchCaptor",value:function(){return this.touchCaptor}},{key:"getDimensions",value:function(){return{width:this.width,height:this.height}}},{key:"getGraphDimensions",value:function(){var e=this.customBBox||this.nodeExtent;return{width:e.x[1]-e.x[0]||1,height:e.y[1]-e.y[0]||1}}},{key:"getNodeDisplayData",value:function(e){var a=this.internals.nodeDataCache[e];return a?Object.assign({},a):void 0}},{key:"getEdgeDisplayData",value:function(e){var a=this.internals.edgeDataCache[e];return a?Object.assign({},a):void 0}},{key:"getNodeState",value:function(e){return this.stateManager.getNodeState(e)}},{key:"getEdgeState",value:function(e){return this.stateManager.getEdgeState(e)}},{key:"getGraphState",value:function(){return this.stateManager.getGraphState()}},{key:"setNodeState",value:function(e,a){return this.stateManager.setNodeState(e,a),this}},{key:"setEdgeState",value:function(e,a){return this.stateManager.setEdgeState(e,a),this}},{key:"setGraphState",value:function(e){return this.stateManager.setGraphState(e),this}},{key:"_setPanning",value:function(e){this.stateManager.setGraphState({isPanning:e})}},{key:"_setZooming",value:function(e){this.stateManager.setGraphState({isZooming:e})}},{key:"_hasNodeDrag",value:function(){var e=this.internals.dragManager;return!!(e.pendingNode||e.session)}},{key:"_showGestureHint",value:function(e){var a=this.internals.settings;a.gestureTarget==="shared"&&(this.gestureHint=this.gestureHint||new Zh(this.container),this.gestureHint.show(e,a))}},{key:"setNodesState",value:function(e,a){return this.stateManager.setNodesState(e,a),this}},{key:"setEdgesState",value:function(e,a){return this.stateManager.setEdgesState(e,a),this}},{key:"updateContainerCursor",value:function(){var e=this.stateManager.hovered,a=this.resolvedStageStyle.cursor||"";this.container.style.cursor=e&&Gh(this.internals,e)||a}},{key:"refreshStageStyle",value:function(){this.resolvedStageStyle=ii(this.stylesDeclaration.stage,this.stateManager.graphState),this.resolvedStageStyle.background!==void 0&&(this.container.style.backgroundColor=this.resolvedStageStyle.background),this.updateContainerCursor()}},{key:"getNodeDisplayedLabels",value:function(){return new Set(this.labelRenderer.displayedNodeLabels)}},{key:"getEdgeDisplayedLabels",value:function(){return new Set(this.labelRenderer.displayedEdgeLabels)}},{key:"getSettings",value:function(){return Y({},this.internals.settings)}},{key:"getSetting",value:function(e){return this.internals.settings[e]}},{key:"getStyles",value:function(){return Y({},this.stylesDeclaration)}},{key:"getPrimitives",value:function(){return Y({},this.internals.primitives)}},{key:"setSetting",value:function(e,a){return this.internals.settings[e]=a,_r(this.internals.settings),this.handleSettingsUpdate(),this.scheduleRefresh(),this}},{key:"updateSetting",value:function(e,a){return this.setSetting(e,a(this.internals.settings[e])),this}},{key:"setSettings",value:function(e){return this.internals.settings=Y(Y({},this.internals.settings),e),_r(this.internals.settings),this.handleSettingsUpdate(),this.scheduleRefresh(),this}},{key:"resize",value:function(e){var a=this.width,i=this.height;if(this.width=this.container.offsetWidth,this.height=this.container.offsetHeight,this.internals.pixelRatio=Kr(),this.width===0)if(this.internals.settings.allowInvalidContainer)this.width=1;else throw new Error("Sigma: Container has no width. You can set the allowInvalidContainer setting to true to stop seeing this error.");if(this.height===0)if(this.internals.settings.allowInvalidContainer)this.height=1;else throw new Error("Sigma: Container has no height. You can set the allowInvalidContainer setting to true to stop seeing this error.");if(!e&&a===this.width&&i===this.height)return this;this.labelRenderer.labelsDirty=!0;for(var s=0,o=[this.mouseLayer].concat(ce(Object.values(this.extraElements)));s<o.length;s++){var l=o[s];l.style.width=this.width+"px",l.style.height=this.height+"px"}return this.webGLContext&&(this.stageCanvas.setAttribute("width",this.width*this.internals.pixelRatio+"px"),this.stageCanvas.setAttribute("height",this.height*this.internals.pixelRatio+"px"),this.webGLContext.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio)),this.emit("resize"),this}},{key:"clear",value:function(){return this.emit("beforeClear"),this.webGLContext.bindFramebuffer(WebGLRenderingContext.FRAMEBUFFER,null),this.webGLContext.clear(WebGLRenderingContext.COLOR_BUFFER_BIT),this.emit("afterClear"),this}},{key:"scheduleStateRefresh",value:function(){this.needToRefreshState=!0,this.scheduleRender()}},{key:"refreshState",value:function(){var e=this,a;this.stateManager.flushGraphStateFlags();var i=this.stateManager.graphStateChanged&&this.internals.nodeStyleAnalysis.dependency==="graph-state",s=this.stateManager.graphStateChanged&&this.edgeStyleAnalysis.dependency==="graph-state",o=!1;if(i)this.internals.graph.forEachNode(function(p){e.refreshNodeState(p)&&(o=!0)});else if(this.internals.nodeStyleAnalysis.dependency!=="static"){var l=V(this.stateManager.dirtyNodes),u;try{for(l.s();!(u=l.n()).done;){var d=u.value;this.refreshNodeState(d)&&(o=!0)}}catch(p){l.e(p)}finally{l.f()}}if(s)this.internals.graph.forEachEdge(function(p){e.refreshEdgeState(p)&&(o=!0)});else if(this.edgeStyleAnalysis.dependency!=="static"){var c=V(this.stateManager.dirtyEdges),h;try{for(c.s();!(h=c.n()).done;){var g=h.value;this.refreshEdgeState(g)&&(o=!0)}}catch(p){c.e(p)}finally{c.f()}}this.stateManager.graphStateChanged&&(a=this.stylesDeclaration)!==null&&a!==void 0&&a.stage&&this.refreshStageStyle(),this.stateManager.clearDirtyTracking(),o&&(this.pendingProcess="full")}},{key:"refreshNodeState",value:function(e){var a=this.internals.nodeDataCache[e];if(!a||this.nodeReducer){var i,s,o,l,u=(i=this.internals.nodeDataCache[e])===null||i===void 0?void 0:i.depth,d=(s=this.internals.nodeDataCache[e])===null||s===void 0?void 0:s.zIndex,c=(o=this.internals.nodeDataCache[e])===null||o===void 0?void 0:o.labelAttachment;this.updateNode(e);var h=this.internals.nodeDataCache[e];this.internals.attachmentManager&&h.labelAttachment!==c&&this.internals.attachmentManager.invalidateNode(e);var g;this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&h.shape&&h.shape in this.internals.nodeShapeMap?g=this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[h.shape]]:g=qn(h.shape||"circle"),(l=this.internals.nodeDataTexture).updateNode.apply(l,[e,h.x,h.y,h.size,g].concat(ce(xr(h)),[h.color])),u&&h.depth!==u&&this.updateNodeDepthRanges(e,u,h.depth);var p=this.nodeProgramIndex[e];return p!==void 0&&(this.addNodeToProgram(e,p),this.nodeProgram.invalidateBuffers()),d!==void 0&&h.zIndex!==d}var b=this.internals.graph.getNodeAttributes(e),m=this.stateManager.getNodeState(e),f=a.size,y=a.shape,x=a.depth,v=a.zIndex,_=a.labelAttachment,T=a.rotationAlignment,w=a.labelRotationAlignment,E=a.color;ri(this.stylesDeclaration.nodes,b,m,this.stateManager.graphState,this.internals.graph,a),this.postEvaluateNode(a,b,m);var C=this.nodeGraphCoords[e],R=a.x!==C.x||a.y!==C.y;if(R&&(C.x=a.x,C.y=a.y),this.normalizationFunction.applyTo(a),this.internals.nodeShapeMap?(!a.shape||!(a.shape in this.internals.nodeShapeMap))&&(a.shape=Object.keys(this.internals.nodeShapeMap)[0]):this.nodeShapeSlug&&(a.shape=this.nodeShapeSlug),this.internals.attachmentManager&&a.labelAttachment!==_&&this.internals.attachmentManager.invalidateNode(e),Ut(this.internals.nodesWithForcedLabels,e,Lt(a)),Ut(this.internals.nodesWithBackdrop,e,li(a)),R||a.size!==f||a.shape!==y||a.rotationAlignment!==T||a.labelRotationAlignment!==w||a.color!==E){var G,D;this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&a.shape&&a.shape in this.internals.nodeShapeMap?D=this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[a.shape]]:D=qn(a.shape||"circle"),(G=this.internals.nodeDataTexture).updateNode.apply(G,[e,a.x,a.y,a.size,D].concat(ce(xr(a)),[a.color]))}this.itemBuckets.nodes.set(e,a.depth),a.depth!==x&&this.updateNodeDepthRanges(e,x,a.depth);var S=this.nodeProgramIndex[e];return S!==void 0&&(this.addNodeToProgram(e,S),this.nodeProgram.invalidateBuffers()),a.zIndex!==v}},{key:"refreshEdgeState",value:function(e){var a=this.internals.edgeDataCache[e];if(!a||this.edgeReducer){var i=a?.depth,s=a?.zIndex;this.updateEdge(e);var o=this.internals.edgeDataCache[e];i&&o.depth!==i&&this.updateEdgeDepthRanges(e,i,o.depth);var l=this.edgeProgramIndex[e];return l!==void 0&&(this.addEdgeToProgram(e,l),this.edgeProgram.invalidateBuffers()),s!==void 0&&o.zIndex!==s}var u=this.internals.graph.getEdgeAttributes(e),d=this.stateManager.getEdgeState(e),c=a.depth,h=a.zIndex,g=a.size,p=a.path,b=a.selfLoopPath,m=a.parallelPath,f=a.head,y=a.tail;ai(this.stylesDeclaration.edges,u,d,this.stateManager.graphState,this.internals.graph,a),this.postEvaluateEdge(a,u),this.applyEdgeSpread(e,a,d),Ut(this.internals.edgesWithForcedLabels,e,Lt(a)),this.itemBuckets.edges.set(e,a.depth),a.depth!==c&&this.updateEdgeDepthRanges(e,c,a.depth);var x=this.edgeProgramIndex[e];if(x!==void 0){var v=a.size!==g||a.path!==p||a.selfLoopPath!==b||a.parallelPath!==m||a.head!==f||a.tail!==y;if(v)this.addEdgeToProgram(e,x),this.edgeProgram.invalidateBuffers();else{var _=this.internals.graph.source(e),T=this.internals.graph.target(e),w=this.internals.nodeDataCache[_],E=this.internals.nodeDataCache[T],C=this.edgeTextureIndexCache[e];this.edgeProgram.process(Pt(this.pickingState,"edge",e),x,w,E,a,C),this.edgeProgram.invalidateBuffers()}}return a.zIndex!==h}},{key:"refresh",value:function(e){var a=this,i=e?.skipIndexation!==void 0?e?.skipIndexation:!1,s=e?.schedule!==void 0?e.schedule:!1,o=!e||!e.partialGraph;if(o)this.clearEdgeIndices(),this.clearNodeIndices(),this.internals.graph.forEachNode(function(w){return a.addNode(w)}),this.edgeGroups.rebuild(),this.internals.graph.forEachEdge(function(w){return a.addEdge(w)}),this.pendingProcess="full";else{for(var l,u,d=((l=e.partialGraph)===null||l===void 0?void 0:l.nodes)||[],c=0,h=d?.length||0;c<h;c++){var g,p,b=""+d[c],m=(g=this.internals.nodeDataCache[b])===null||g===void 0?void 0:g.labelAttachment;if(this.updateNode(b),this.internals.attachmentManager&&((p=this.internals.nodeDataCache[b])!==null&&p!==void 0&&p.labelAttachment||m)&&this.internals.attachmentManager.invalidateNode(b),i){var f=this.nodeProgramIndex[b];if(f===void 0)throw new Error('Sigma: node "'.concat(b,`" can't be repaint`));this.addNodeToProgram(b,f)}}i&&d.length>0&&(this.nodeProgram.invalidateBuffers(),this.labelRenderer.labelsDirty=!0);for(var y=(e==null||(u=e.partialGraph)===null||u===void 0?void 0:u.edges)||[],x=0,v=y.length;x<v;x++){var _=""+y[x];if(this.updateEdge(_),i){var T=this.edgeProgramIndex[_];if(T===void 0)throw new Error('Sigma: edge "'.concat(_,`" can't be repaint`));this.addEdgeToProgram(_,T)}}i&&y.length>0&&(this.edgeProgram.invalidateBuffers(),this.labelRenderer.labelsDirty=!0),!i&&this.pendingProcess!=="full"&&(this.pendingProcess=y.length>0?"full":"nodes")}return s?this.scheduleRender():this.render(),this}},{key:"scheduleRender",value:function(){var e=this;return this.renderFrame||(this.renderFrame=requestAnimationFrame(function(){e.render()})),this}},{key:"scheduleRefresh",value:function(e){return this.refresh(Y(Y({},e),{},{schedule:!0}))}},{key:"getViewportZoomedState",value:function(e,a){var i=this.camera.getState(),s=i.ratio,o=i.angle,l=i.x,u=i.y,d=this.internals.settings,c=d.minCameraRatio,h=d.maxCameraRatio;typeof h=="number"&&(a=Math.min(a,h)),typeof c=="number"&&(a=Math.max(a,c));var g=a/s,p={x:this.width/2,y:this.height/2},b=this.viewportToFramedGraph(e),m=this.viewportToFramedGraph(p);return{angle:o,x:(b.x-m.x)*(1-g)+l,y:(b.y-m.y)*(1-g)+u,ratio:a}}},{key:"viewRectangle",value:function(){var e=this.viewportToFramedGraph({x:0,y:0}),a=this.viewportToFramedGraph({x:this.width,y:0}),i=this.viewportToFramedGraph({x:0,y:this.height});return{x1:e.x,y1:e.y,x2:a.x,y2:a.y,height:a.y-i.y}}},{key:"framedGraphToViewport",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=!!a.cameraState||!!a.viewportDimensions||!!a.graphDimensions||!!a.padding,s=a.matrix||(i?kt(a.cameraState||this.camera.getState(),a.viewportDimensions||this.getDimensions(),a.graphDimensions||this.getGraphDimensions(),a.padding||this.getStagePadding()):this.matrix),o=Sn(s,e);return{x:(1+o.x)*this.width/2,y:(1-o.y)*this.height/2}}},{key:"viewportToFramedGraph",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=!!a.cameraState||!!a.viewportDimensions||!!a.graphDimensions||!!a.padding,s=a.matrix||(i?kt(a.cameraState||this.camera.getState(),a.viewportDimensions||this.getDimensions(),a.graphDimensions||this.getGraphDimensions(),a.padding||this.getStagePadding(),!0):this.invMatrix),o=Sn(s,{x:e.x/this.width*2-1,y:1-e.y/this.height*2});return isNaN(o.x)&&(o.x=0),isNaN(o.y)&&(o.y=0),o}},{key:"viewportToGraph",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.normalizationFunction.inverse(this.viewportToFramedGraph(e,a))}},{key:"graphToViewport",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.framedGraphToViewport(this.normalizationFunction(e),a)}},{key:"graphToFramedGraph",value:function(e){return this.normalizationFunction(e)}},{key:"framedGraphToGraph",value:function(e){return this.normalizationFunction.inverse(e)}},{key:"getGraphToViewportRatio",value:function(){var e={x:0,y:0},a={x:1,y:1},i=Math.sqrt(Math.pow(e.x-a.x,2)+Math.pow(e.y-a.y,2)),s=this.graphToViewport(e),o=this.graphToViewport(a),l=Math.sqrt(Math.pow(s.x-o.x,2)+Math.pow(s.y-o.y,2));return l/i}},{key:"computeNodeExtent",value:function(){var e=this.nodeGraphCoords,a=Object.keys(e);if(!a.length)return{x:[0,1],y:[0,1]};for(var i=1/0,s=-1/0,o=1/0,l=-1/0,u=0,d=a.length;u<d;u++){var c=e[a[u]],h=c.x,g=c.y;h<i&&(i=h),h>s&&(s=h),g<o&&(o=g),g>l&&(l=g)}return{x:[i,s],y:[o,l]}}},{key:"getBBox",value:function(){return this.nodeExtent}},{key:"getCustomBBox",value:function(){return this.customBBox}},{key:"setCustomBBox",value:function(e){return this.customBBox=e,this.scheduleRender(),this}},{key:"kill",value:function(){var e,a,i,s,o;this.emit("kill"),this.removeAllListeners(),this.camera.cancelAnimation(),this.unbindCameraHandlers(),window.removeEventListener("resize",this.activeListeners.handleResize),this.mouseCaptor.kill(),this.touchCaptor.kill(),this.internals.hoverResolver.kill(),this.unbindGraphHandlers(),this.clearIndices(),this.clearState(),this.internals.nodeDataCache={},this.internals.edgeDataCache={},this.renderFrame&&(cancelAnimationFrame(this.renderFrame),this.renderFrame=null);for(var l=this.container;l.firstChild;)l.removeChild(l.firstChild);this.nodeProgram.kill(),this.nodeFramePass.kill(),this.edgeProgram.kill(),this.edgeFramePass.kill(),this.internals.labelProgram.kill(),(e=this.internals.edgeLabelProgram)===null||e===void 0||e.kill(),(a=this.internals.edgeLabelBackgroundProgram)===null||a===void 0||a.kill(),this.internals.backdropProgram.kill(),this.internals.labelBackgroundProgram.kill(),(i=this.internals.attachmentProgram)===null||i===void 0||i.kill(),(s=this.internals.attachmentManager)===null||s===void 0||s.kill(),this.internals.attachmentProgram=null,this.internals.attachmentManager=null;var u=V(this.customLayerPrograms.values()),d;try{for(u.s();!(d=u.n()).done;){var c=d.value.program;c.kill()}}catch(p){u.e(p)}finally{u.f()}if(this.customLayerPrograms.clear(),this.sdfAtlas&&(this.sdfAtlas=null),this.internals.nodeDataTexture&&(this.internals.nodeDataTexture.kill(),this.internals.nodeDataTexture=null),this.internals.nodeFrameTexture&&(this.internals.nodeFrameTexture.kill(),this.internals.nodeFrameTexture=null),this.internals.edgeDataTexture&&(this.internals.edgeDataTexture.kill(),this.internals.edgeDataTexture=null),this.internals.edgeFrameTexture&&(this.internals.edgeFrameTexture.kill(),this.internals.edgeFrameTexture=null),this.webGLContext){var h;(h=this.webGLContext.getExtension("WEBGL_lose_context"))===null||h===void 0||h.loseContext(),this.webGLContext=null}(o=this.gestureHint)===null||o===void 0||o.kill(),this.gestureHint=null,this.mouseLayer.remove();for(var g in this.extraElements)this.extraElements[g].remove();this.extraElements={}}},{key:"scaleSize",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:1,a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:this.camera.ratio;return e/this.internals.settings.zoomToSizeRatioFunction(a)*(this.getSetting("itemSizesReference")==="positions"?a*this.graphToViewportRatio:1)}},{key:"getStageCanvas",value:function(){return this.stageCanvas}},{key:"getMouseLayer",value:function(){return this.mouseLayer}}])})(ba),sf=of,Ar,ji;function _s(){if(ji)return Ar;ji=1;function r(t){return!t||typeof t!="object"||typeof t=="function"||Array.isArray(t)||t instanceof Set||t instanceof Map||t instanceof RegExp||t instanceof Date}function n(t,e){t=t||{};var a={};for(var i in e){var s=t[i],o=e[i];if(!r(o)){a[i]=n(s,o);continue}s===void 0?a[i]=o:a[i]=s}return a}return Ar=n,Ar}var Rr,Hi;function lf(){if(Hi)return Rr;Hi=1;var r=ir();return Rr=function(t){if(!r(t))throw new Error("graphology-utils/infer-type: expecting a valid graphology instance.");var e=t.type;return e!=="mixed"?e:t.directedSize===0&&t.undirectedSize===0||t.directedSize>0&&t.undirectedSize>0?"mixed":t.directedSize>0?"directed":"undirected"},Rr}var Dr,$i;function Ts(){if($i)return Dr;$i=1;function r(n){if(typeof n!="function")throw new Error("obliterator/iterator: expecting a function!");this.next=n}return typeof Symbol<"u"&&(r.prototype[Symbol.iterator]=function(){return this}),r.of=function(){var n=arguments,t=n.length,e=0;return new r(function(){return e>=t?{done:!0}:{done:!1,value:n[e++]}})},r.empty=function(){var n=new r(function(){return{done:!0}});return n},r.fromSequence=function(n){var t=0,e=n.length;return new r(function(){return t>=e?{done:!0}:{done:!1,value:n[t++]}})},r.is=function(n){return n instanceof r?!0:typeof n=="object"&&n!==null&&typeof n.next=="function"},Dr=r,Dr}var Cr={},Vi;function ka(){return Vi||(Vi=1,(function(r){var n=Math.pow(2,8)-1,t=Math.pow(2,16)-1,e=Math.pow(2,32)-1,a=Math.pow(2,7)-1,i=Math.pow(2,15)-1,s=Math.pow(2,31)-1;r.getPointerArray=function(l){var u=l-1;if(u<=n)return Uint8Array;if(u<=t)return Uint16Array;if(u<=e)return Uint32Array;throw new Error("mnemonist: Pointer Array of size > 4294967295 is not supported.")},r.getSignedPointerArray=function(l){var u=l-1;return u<=a?Int8Array:u<=i?Int16Array:u<=s?Int32Array:Float64Array},r.getNumberType=function(l){return l===(l|0)?Math.sign(l)===-1?l<=127&&l>=-128?Int8Array:l<=32767&&l>=-32768?Int16Array:Int32Array:l<=255?Uint8Array:l<=65535?Uint16Array:Uint32Array:Float64Array};var o={Uint8Array:1,Int8Array:2,Uint16Array:3,Int16Array:4,Uint32Array:5,Int32Array:6,Float32Array:7,Float64Array:8};r.getMinimalRepresentation=function(l,u){var d=null,c=0,h,g,p,b,m;for(b=0,m=l.length;b<m;b++)p=u?u(l[b]):l[b],g=r.getNumberType(p),h=o[g.name],h>c&&(c=h,d=g);return d},r.isTypedArray=function(l){return typeof ArrayBuffer<"u"&&ArrayBuffer.isView(l)},r.concat=function(){var l=0,u,d,c;for(u=0,c=arguments.length;u<c;u++)l+=arguments[u].length;var h=new arguments[0].constructor(l);for(u=0,d=0;u<c;u++)h.set(arguments[u],d),d+=arguments[u].length;return h},r.indices=function(l){for(var u=r.getPointerArray(l),d=new u(l),c=0;c<l;c++)d[c]=c;return d}})(Cr)),Cr}var kr,qi;function uf(){if(qi)return kr;qi=1;var r=Ts(),n=ka().getPointerArray;function t(e,a){arguments.length<2&&(a=e,e=Array);var i=n(a);this.size=0,this.length=a,this.dense=new i(a),this.sparse=new i(a),this.vals=new e(a)}return t.prototype.clear=function(){this.size=0},t.prototype.has=function(e){var a=this.sparse[e];return a<this.size&&this.dense[a]===e},t.prototype.get=function(e){var a=this.sparse[e];if(a<this.size&&this.dense[a]===e)return this.vals[a]},t.prototype.set=function(e,a){var i=this.sparse[e];return i<this.size&&this.dense[i]===e?(this.vals[i]=a,this):(this.dense[this.size]=e,this.sparse[e]=this.size,this.vals[this.size]=a,this.size++,this)},t.prototype.delete=function(e){var a=this.sparse[e];return a>=this.size||this.dense[a]!==e?!1:(a=this.dense[this.size-1],this.dense[this.sparse[e]]=a,this.sparse[a]=this.sparse[e],this.size--,!0)},t.prototype.forEach=function(e,a){a=arguments.length>1?a:this;for(var i=0;i<this.size;i++)e.call(a,this.vals[i],this.dense[i])},t.prototype.keys=function(){var e=this.size,a=this.dense,i=0;return new r(function(){if(i<e){var s=a[i];return i++,{value:s}}return{done:!0}})},t.prototype.values=function(){var e=this.size,a=this.vals,i=0;return new r(function(){if(i<e){var s=a[i];return i++,{value:s}}return{done:!0}})},t.prototype.entries=function(){var e=this.size,a=this.dense,i=this.vals,s=0;return new r(function(){if(s<e){var o=[a[s],i[s]];return s++,{value:o}}return{done:!0}})},typeof Symbol<"u"&&(t.prototype[Symbol.iterator]=t.prototype.entries),t.prototype.inspect=function(){for(var e=new Map,a=0;a<this.size;a++)e.set(this.dense[a],this.vals[a]);return Object.defineProperty(e,"constructor",{value:t,enumerable:!1}),e.length=this.length,this.vals.constructor!==Array&&(e.type=this.vals.constructor.name),e},typeof Symbol<"u"&&(t.prototype[Symbol.for("nodejs.util.inspect.custom")]=t.prototype.inspect),kr=t,kr}var Lr,Xi;function df(){if(Xi)return Lr;Xi=1;var r=Ts(),n=ka().getPointerArray;function t(e){var a=n(e);this.start=0,this.size=0,this.capacity=e,this.dense=new a(e),this.sparse=new a(e)}return t.prototype.clear=function(){this.start=0,this.size=0},t.prototype.has=function(e){if(this.size===0)return!1;var a=this.sparse[e],i=a<this.capacity&&a>=this.start&&a<this.start+this.size||a<(this.start+this.size)%this.capacity;return i&&this.dense[a]===e},t.prototype.enqueue=function(e){var a=this.sparse[e];if(this.size!==0){var i=a<this.capacity&&a>=this.start&&a<this.start+this.size||a<(this.start+this.size)%this.capacity;if(i&&this.dense[a]===e)return this}return a=(this.start+this.size)%this.capacity,this.dense[a]=e,this.sparse[e]=a,this.size++,this},t.prototype.dequeue=function(){if(this.size!==0){var e=this.start;this.size--,this.start++,this.start===this.capacity&&(this.start=0);var a=this.dense[e];return this.sparse[a]=this.capacity,a}},t.prototype.forEach=function(e,a){a=arguments.length>1?a:this;for(var i=this.capacity,s=this.size,o=this.start,l=0;l<s;)e.call(a,this.dense[o],l,this),o++,l++,o===i&&(o=0)},t.prototype.values=function(){var e=this.dense,a=this.capacity,i=this.size,s=this.start,o=0;return new r(function(){if(o>=i)return{done:!0};var l=e[s];return s++,o++,s===a&&(s=0),{value:l,done:!1}})},typeof Symbol<"u"&&(t.prototype[Symbol.iterator]=t.prototype.values),t.prototype.inspect=function(){var e=[];return this.forEach(function(a){e.push(a)}),Object.defineProperty(e,"constructor",{value:t,enumerable:!1}),e.capacity=this.capacity,e},typeof Symbol<"u"&&(t.prototype[Symbol.for("nodejs.util.inspect.custom")]=t.prototype.inspect),Lr=t,Lr}var Pr,Yi;function cf(){if(Yi)return Pr;Yi=1;function r(t){return function(e){return typeof e!="number"&&(e=e.length),Math.floor(t()*e)}}var n=r(Math.random);return n.createRandomIndex=r,Pr=n,Pr}var Un={},vn={},Ki;function Ss(){if(Ki)return vn;Ki=1;function r(e){return typeof e!="number"||isNaN(e)?1:e}function n(e,a){var i={},s=function(u){return typeof u>"u"?a:u};typeof a=="function"&&(s=a);var o=function(u){return s(u[e])},l=function(){return s(void 0)};return typeof e=="string"?(i.fromAttributes=o,i.fromGraph=function(u,d){return o(u.getNodeAttributes(d))},i.fromEntry=function(u,d){return o(d)}):typeof e=="function"?(i.fromAttributes=function(){throw new Error("graphology-utils/getters/createNodeValueGetter: irrelevant usage.")},i.fromGraph=function(u,d){return s(e(d,u.getNodeAttributes(d)))},i.fromEntry=function(u,d){return s(e(u,d))}):(i.fromAttributes=l,i.fromGraph=l,i.fromEntry=l),i}function t(e,a){var i={},s=function(u){return typeof u>"u"?a:u};typeof a=="function"&&(s=a);var o=function(u){return s(u[e])},l=function(){return s(void 0)};return typeof e=="string"?(i.fromAttributes=o,i.fromGraph=function(u,d){return o(u.getEdgeAttributes(d))},i.fromEntry=function(u,d){return o(d)},i.fromPartialEntry=i.fromEntry,i.fromMinimalEntry=i.fromEntry):typeof e=="function"?(i.fromAttributes=function(){throw new Error("graphology-utils/getters/createEdgeValueGetter: irrelevant usage.")},i.fromGraph=function(u,d){var c=u.extremities(d);return s(e(d,u.getEdgeAttributes(d),c[0],c[1],u.getNodeAttributes(c[0]),u.getNodeAttributes(c[1]),u.isUndirected(d)))},i.fromEntry=function(u,d,c,h,g,p,b){return s(e(u,d,c,h,g,p,b))},i.fromPartialEntry=function(u,d,c,h){return s(e(u,d,c,h))},i.fromMinimalEntry=function(u,d){return s(e(u,d))}):(i.fromAttributes=l,i.fromGraph=l,i.fromEntry=l,i.fromMinimalEntry=l),i}return vn.createNodeValueGetter=n,vn.createEdgeValueGetter=t,vn.createEdgeWeightGetter=function(e){return t(e,r)},vn}var Zi;function hf(){if(Zi)return Un;Zi=1;var r=ka(),n=_s(),t=Ss().createEdgeWeightGetter,e=Symbol.for("nodejs.util.inspect.custom"),a={getEdgeWeight:"weight",keepDendrogram:!1,resolution:1};function i(o,l){l=n(l,a);var u=l.resolution,d=t(l.getEdgeWeight).fromEntry,c=(o.size-o.selfLoopCount)*2,h=r.getPointerArray(c),g=r.getPointerArray(o.order+1),p=l.getEdgeWeight?Float64Array:r.getPointerArray(o.size*2);this.C=o.order,this.M=0,this.E=c,this.U=0,this.resolution=u,this.level=0,this.graph=o,this.nodes=new Array(o.order),this.keepDendrogram=l.keepDendrogram,this.neighborhood=new g(c),this.weights=new p(c),this.loops=new p(o.order),this.starts=new h(o.order+1),this.belongings=new g(o.order),this.dendrogram=[],this.mapping=null,this.counts=new g(o.order),this.unused=new g(o.order),this.totalWeights=new p(o.order);var b={},m,f=0,y=0,x=this;o.forEachNode(function(v){x.nodes[f]=v,b[v]=f,y+=o.undirectedDegreeWithoutSelfLoops(v),x.starts[f]=y,x.belongings[f]=f,x.counts[f]=1,f++}),o.forEachEdge(function(v,_,T,w,E,C,R){if(m=d(v,_,T,w,E,C,R),T=b[T],w=b[w],x.M+=m,T===w)x.totalWeights[T]+=m*2,x.loops[T]=m*2;else{x.totalWeights[T]+=m,x.totalWeights[w]+=m;var G=--x.starts[T],D=--x.starts[w];x.neighborhood[G]=w,x.neighborhood[D]=T,x.weights[G]=m,x.weights[D]=m}}),this.starts[f]=this.E,this.keepDendrogram?this.dendrogram.push(this.belongings.slice()):this.mapping=this.belongings.slice()}i.prototype.isolate=function(o,l){var u=this.belongings[o];if(this.counts[u]===1)return u;var d=this.unused[--this.U],c=this.loops[o];return this.totalWeights[u]-=l+c,this.totalWeights[d]+=l+c,this.belongings[o]=d,this.counts[u]--,this.counts[d]++,d},i.prototype.move=function(o,l,u){var d=this.belongings[o],c=this.loops[o];this.totalWeights[d]-=l+c,this.totalWeights[u]+=l+c,this.belongings[o]=u;var h=this.counts[d]--===1;this.counts[u]++,h&&(this.unused[this.U++]=d)},i.prototype.computeNodeDegree=function(o){var l,u,d,c=0;for(l=this.starts[o],u=this.starts[o+1];l<u;l++)d=this.weights[l],c+=d;return c},i.prototype.expensiveIsolate=function(o){var l=this.computeNodeDegree(o);return this.isolate(o,l)},i.prototype.expensiveMove=function(o,l){var u=this.computeNodeDegree(o);this.move(o,u,l)},i.prototype.zoomOut=function(){var o=new Array(this.C-this.U),l={},u=this.nodes.length,d=0,c=0,h,g,p,b,m,f,y,x,v;for(h=0,p=this.C;h<p;h++)f=this.belongings[h],f in l||(l[f]=d,o[d]={adj:{},totalWeights:this.totalWeights[f],internalWeights:0},d++),this.belongings[h]=l[f];var _,T;if(this.keepDendrogram){for(_=this.dendrogram[this.level],T=new(r.getPointerArray(d))(u),h=0;h<u;h++)T[h]=this.belongings[_[h]];this.dendrogram.push(T)}else for(h=0;h<u;h++)this.mapping[h]=this.belongings[this.mapping[h]];for(h=0,p=this.C;h<p;h++)for(f=this.belongings[h],x=o[f],v=x.adj,x.internalWeights+=this.loops[h],g=this.starts[h],b=this.starts[h+1];g<b;g++){if(m=this.neighborhood[g],y=this.belongings[m],f===y){x.internalWeights+=this.weights[g];continue}y in v||(v[y]=0),v[y]+=this.weights[g]}for(this.C=d,m=0,f=0;f<d;f++){x=o[f],v=x.adj,f=+f,this.totalWeights[f]=x.totalWeights,this.loops[f]=x.internalWeights,this.counts[f]=1,this.starts[f]=m,this.belongings[f]=f;for(y in v)this.neighborhood[m]=+y,this.weights[m]=v[y],c++,m++}return this.starts[d]=c,this.E=c,this.U=0,this.level++,l},i.prototype.modularity=function(){var o,l,u,d,c,h=0,g=this.M*2,p=new Float64Array(this.C);for(u=0;u<this.C;u++)for(o=this.belongings[u],p[o]+=this.loops[u],d=this.starts[u],c=this.starts[u+1];d<c;d++)l=this.belongings[this.neighborhood[d]],o===l&&(p[o]+=this.weights[d]);for(u=0;u<this.C;u++)h+=p[u]/g-Math.pow(this.totalWeights[u]/g,2)*this.resolution;return h},i.prototype.delta=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u/c-h*l*this.resolution/(2*c*c)},i.prototype.deltaWithOwnCommunity=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u/c-(h-l)*l*this.resolution/(2*c*c)},i.prototype.fastDelta=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u-l*h*this.resolution/(2*c)},i.prototype.fastDeltaWithOwnCommunity=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u-l*(h-l)*this.resolution/(2*c)},i.prototype.bounds=function(o){return[this.starts[o],this.starts[o+1]]},i.prototype.project=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.starts[d],o.starts[d+1])).map(function(c){return o.nodes[c]})}),l},i.prototype.collect=function(o){arguments.length<1&&(o=this.level);var l={},u=this.keepDendrogram?this.dendrogram[o]:this.mapping,d,c;for(d=0,c=u.length;d<c;d++)l[this.nodes[d]]=u[d];return l},i.prototype.assign=function(o,l){arguments.length<2&&(l=this.level);var u=this.keepDendrogram?this.dendrogram[l]:this.mapping,d,c;for(d=0,c=u.length;d<c;d++)this.graph.setNodeAttribute(this.nodes[d],o,u[d])},i.prototype[e]=function(){var o={};Object.defineProperty(o,"constructor",{value:i,enumerable:!1}),o.C=this.C,o.M=this.M,o.E=this.E,o.U=this.U,o.resolution=this.resolution,o.level=this.level,o.nodes=this.nodes,o.starts=this.starts.slice(0,o.C+1);var l=["neighborhood","weights"],u=["counts","loops","belongings","totalWeights"],d=this;return l.forEach(function(c){o[c]=d[c].slice(0,o.E)}),u.forEach(function(c){o[c]=d[c].slice(0,o.C)}),o.unused=this.unused.slice(0,this.U),this.keepDendrogram?o.dendrogram=this.dendrogram:o.mapping=this.mapping,o};function s(o,l){l=n(l,a);var u=l.resolution,d=t(l.getEdgeWeight).fromEntry,c=(o.size-o.selfLoopCount)*2,h=r.getPointerArray(c),g=r.getPointerArray(o.order+1),p=l.getEdgeWeight?Float64Array:r.getPointerArray(o.size*2);this.C=o.order,this.M=0,this.E=c,this.U=0,this.resolution=u,this.level=0,this.graph=o,this.nodes=new Array(o.order),this.keepDendrogram=l.keepDendrogram,this.neighborhood=new g(c),this.weights=new p(c),this.loops=new p(o.order),this.starts=new h(o.order+1),this.offsets=new h(o.order),this.belongings=new g(o.order),this.dendrogram=[],this.counts=new g(o.order),this.unused=new g(o.order),this.totalInWeights=new p(o.order),this.totalOutWeights=new p(o.order);var b={},m,f=0,y=0,x=this;o.forEachNode(function(v){x.nodes[f]=v,b[v]=f,y+=o.outDegreeWithoutSelfLoops(v),x.starts[f]=y,y+=o.inDegreeWithoutSelfLoops(v),x.offsets[f]=y,x.belongings[f]=f,x.counts[f]=1,f++}),o.forEachEdge(function(v,_,T,w,E,C,R){if(m=d(v,_,T,w,E,C,R),T=b[T],w=b[w],x.M+=m,T===w)x.loops[T]+=m,x.totalInWeights[T]+=m,x.totalOutWeights[T]+=m;else{x.totalOutWeights[T]+=m,x.totalInWeights[w]+=m;var G=--x.starts[T],D=--x.offsets[w];x.neighborhood[G]=w,x.neighborhood[D]=T,x.weights[G]=m,x.weights[D]=m}}),this.starts[f]=this.E,this.keepDendrogram?this.dendrogram.push(this.belongings.slice()):this.mapping=this.belongings.slice()}return s.prototype.bounds=i.prototype.bounds,s.prototype.inBounds=function(o){return[this.offsets[o],this.starts[o+1]]},s.prototype.outBounds=function(o){return[this.starts[o],this.offsets[o]]},s.prototype.project=i.prototype.project,s.prototype.projectIn=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.offsets[d],o.starts[d+1])).map(function(c){return o.nodes[c]})}),l},s.prototype.projectOut=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.starts[d],o.offsets[d])).map(function(c){return o.nodes[c]})}),l},s.prototype.isolate=function(o,l,u){var d=this.belongings[o];if(this.counts[d]===1)return d;var c=this.unused[--this.U],h=this.loops[o];return this.totalInWeights[d]-=l+h,this.totalInWeights[c]+=l+h,this.totalOutWeights[d]-=u+h,this.totalOutWeights[c]+=u+h,this.belongings[o]=c,this.counts[d]--,this.counts[c]++,c},s.prototype.move=function(o,l,u,d){var c=this.belongings[o],h=this.loops[o];this.totalInWeights[c]-=l+h,this.totalInWeights[d]+=l+h,this.totalOutWeights[c]-=u+h,this.totalOutWeights[d]+=u+h,this.belongings[o]=d;var g=this.counts[c]--===1;this.counts[d]++,g&&(this.unused[this.U++]=c)},s.prototype.computeNodeInDegree=function(o){var l,u,d,c=0;for(l=this.offsets[o],u=this.starts[o+1];l<u;l++)d=this.weights[l],c+=d;return c},s.prototype.computeNodeOutDegree=function(o){var l,u,d,c=0;for(l=this.starts[o],u=this.offsets[o];l<u;l++)d=this.weights[l],c+=d;return c},s.prototype.expensiveMove=function(o,l){var u=this.computeNodeInDegree(o),d=this.computeNodeOutDegree(o);this.move(o,u,d,l)},s.prototype.zoomOut=function(){var o=new Array(this.C-this.U),l={},u=this.nodes.length,d=0,c=0,h,g,p,b,m,f,y,x,v,_,T,w,E;for(h=0,p=this.C;h<p;h++)f=this.belongings[h],f in l||(l[f]=d,o[d]={inAdj:{},outAdj:{},totalInWeights:this.totalInWeights[f],totalOutWeights:this.totalOutWeights[f],internalWeights:0},d++),this.belongings[h]=l[f];var C,R;if(this.keepDendrogram){for(C=this.dendrogram[this.level],R=new(r.getPointerArray(d))(u),h=0;h<u;h++)R[h]=this.belongings[C[h]];this.dendrogram.push(R)}else for(h=0;h<u;h++)this.mapping[h]=this.belongings[this.mapping[h]];for(h=0,p=this.C;h<p;h++)for(f=this.belongings[h],v=this.offsets[h],x=o[f],w=x.inAdj,E=x.outAdj,x.internalWeights+=this.loops[h],g=this.starts[h],b=this.starts[h+1];g<b;g++){if(m=this.neighborhood[g],y=this.belongings[m],_=g<v,T=_?E:w,f===y){_&&(x.internalWeights+=this.weights[g]);continue}y in T||(T[y]=0),T[y]+=this.weights[g]}for(this.C=d,m=0,f=0;f<d;f++){x=o[f],w=x.inAdj,E=x.outAdj,f=+f,this.totalInWeights[f]=x.totalInWeights,this.totalOutWeights[f]=x.totalOutWeights,this.loops[f]=x.internalWeights,this.counts[f]=1,this.starts[f]=m,this.belongings[f]=f;for(y in E)this.neighborhood[m]=+y,this.weights[m]=E[y],c++,m++;this.offsets[f]=m;for(y in w)this.neighborhood[m]=+y,this.weights[m]=w[y],c++,m++}return this.starts[d]=c,this.E=c,this.U=0,this.level++,l},s.prototype.modularity=function(){var o,l,u,d,c,h=0,g=this.M,p=new Float64Array(this.C);for(u=0;u<this.C;u++)for(o=this.belongings[u],p[o]+=this.loops[u],d=this.starts[u],c=this.offsets[u];d<c;d++)l=this.belongings[this.neighborhood[d]],o===l&&(p[o]+=this.weights[d]);for(u=0;u<this.C;u++)h+=p[u]/g-this.totalInWeights[u]*this.totalOutWeights[u]/Math.pow(g,2)*this.resolution;return h},s.prototype.delta=function(o,l,u,d,c){var h=this.M,g=this.totalInWeights[c],p=this.totalOutWeights[c],b=this.loops[o];return l+=b,u+=b,d/h-(u*g+l*p)*this.resolution/(h*h)},s.prototype.deltaWithOwnCommunity=function(o,l,u,d,c){var h=this.M,g=this.totalInWeights[c],p=this.totalOutWeights[c],b=this.loops[o];return l+=b,u+=b,d/h-(u*(g-l)+l*(p-u))*this.resolution/(h*h)},s.prototype.collect=i.prototype.collect,s.prototype.assign=i.prototype.assign,s.prototype[e]=function(){var o={};Object.defineProperty(o,"constructor",{value:s,enumerable:!1}),o.C=this.C,o.M=this.M,o.E=this.E,o.U=this.U,o.resolution=this.resolution,o.level=this.level,o.nodes=this.nodes,o.starts=this.starts.slice(0,o.C+1);var l=["neighborhood","weights"],u=["counts","offsets","loops","belongings","totalInWeights","totalOutWeights"],d=this;return l.forEach(function(c){o[c]=d[c].slice(0,o.E)}),u.forEach(function(c){o[c]=d[c].slice(0,o.C)}),o.unused=this.unused.slice(0,this.U),this.keepDendrogram?o.dendrogram=this.dendrogram:o.mapping=this.mapping,o},Un.UndirectedLouvainIndex=i,Un.DirectedLouvainIndex=s,Un}var Ir,Qi;function ff(){if(Qi)return Ir;Qi=1;var r=_s(),n=ir(),t=lf(),e=uf(),a=df(),i=cf().createRandomIndex,s=hf(),o=s.UndirectedLouvainIndex,l=s.DirectedLouvainIndex,u={nodeCommunityAttribute:"community",getEdgeWeight:"weight",fastLocalMoves:!0,randomWalk:!0,resolution:1,rng:Math.random};function d(f,y,x){var v=f.get(y);typeof v>"u"&&(v=0),v+=x,f.set(y,v)}var c=1e-10;function h(f,y,x,v,_){return Math.abs(v-_)<c?f===y?!1:x>f:v>_}function g(f,y,x){var v=new o(y,{getEdgeWeight:x.getEdgeWeight,keepDendrogram:f,resolution:x.resolution}),_=i(x.rng),T=!0,w=!0,E,C,R=new e(Float64Array,v.C),G,D,S,N,z,L,A,F,P,M,$,j,O,q,Z,U,ie=0,oe=0,de=[],re,te;for(x.fastLocalMoves&&(G=new a(v.C));T;){if(M=v.C,T=!1,w=!0,x.fastLocalMoves){for(te=0,L=x.randomWalk?_(M):0,A=0;A<M;A++,L++)F=L%M,G.enqueue(F);for(;G.size!==0;){for(F=G.dequeue(),oe++,$=0,R.clear(),E=v.belongings[F],D=v.starts[F],S=v.starts[F+1];D<S;D++)P=v.neighborhood[D],N=v.weights[D],C=v.belongings[P],$+=N,d(R,C,N);for(q=v.fastDeltaWithOwnCommunity(F,$,R.get(E)||0,E),O=E,z=0;z<R.size;z++)C=R.dense[z],C!==E&&(j=R.vals[z],ie++,U=v.fastDelta(F,$,j,C),Z=h(O,E,C,U,q),Z&&(q=U,O=C));if(q<0){if(O=v.isolate(F,$),O===E)continue}else{if(O===E)continue;v.move(F,$,O)}for(T=!0,te++,D=v.starts[F],S=v.starts[F+1];D<S;D++)P=v.neighborhood[D],C=v.belongings[P],C!==O&&G.enqueue(P)}de.push(te)}else for(re=[],de.push(re);w;){for(w=!1,te=0,L=x.randomWalk?_(M):0,A=0;A<M;A++,L++){for(F=L%M,oe++,$=0,R.clear(),E=v.belongings[F],D=v.starts[F],S=v.starts[F+1];D<S;D++)P=v.neighborhood[D],N=v.weights[D],C=v.belongings[P],$+=N,d(R,C,N);for(q=v.fastDeltaWithOwnCommunity(F,$,R.get(E)||0,E),O=E,z=0;z<R.size;z++)C=R.dense[z],C!==E&&(j=R.vals[z],ie++,U=v.fastDelta(F,$,j,C),Z=h(O,E,C,U,q),Z&&(q=U,O=C));if(q<0){if(O=v.isolate(F,$),O===E)continue}else{if(O===E)continue;v.move(F,$,O)}w=!0,te++}re.push(te),T=w||T}T&&v.zoomOut()}var ne={index:v,deltaComputations:ie,nodesVisited:oe,moves:de};return ne}function p(f,y,x){var v=new l(y,{getEdgeWeight:x.getEdgeWeight,keepDendrogram:f,resolution:x.resolution}),_=i(x.rng),T=!0,w=!0,E,C,R=new e(Float64Array,v.C),G,D,S,N,z,L,A,F,P,M,$,j,O,q,Z,U,ie,oe,de,re=0,te=0,ne=[],Re,K;for(x.fastLocalMoves&&(G=new a(v.C));T;){if(j=v.C,T=!1,w=!0,x.fastLocalMoves){for(K=0,F=x.randomWalk?_(j):0,P=0;P<j;P++,F++)M=F%j,G.enqueue(M);for(;G.size!==0;){for(M=G.dequeue(),te++,O=0,q=0,R.clear(),E=v.belongings[M],D=v.starts[M],S=v.starts[M+1],N=v.offsets[M];D<S;D++)z=D<N,$=v.neighborhood[D],L=v.weights[D],C=v.belongings[$],z?q+=L:O+=L,d(R,C,L);for(ie=v.deltaWithOwnCommunity(M,O,q,R.get(E)||0,E),U=E,A=0;A<R.size;A++)C=R.dense[A],C!==E&&(Z=R.vals[A],re++,de=v.delta(M,O,q,Z,C),oe=h(U,E,C,de,ie),oe&&(ie=de,U=C));if(ie<0){if(U=v.isolate(M,O,q),U===E)continue}else{if(U===E)continue;v.move(M,O,q,U)}for(T=!0,K++,D=v.starts[M],S=v.starts[M+1];D<S;D++)$=v.neighborhood[D],C=v.belongings[$],C!==U&&G.enqueue($)}ne.push(K)}else for(Re=[],ne.push(Re);w;){for(w=!1,K=0,F=x.randomWalk?_(j):0,P=0;P<j;P++,F++){for(M=F%j,te++,O=0,q=0,R.clear(),E=v.belongings[M],D=v.starts[M],S=v.starts[M+1],N=v.offsets[M];D<S;D++)z=D<N,$=v.neighborhood[D],L=v.weights[D],C=v.belongings[$],z?q+=L:O+=L,d(R,C,L);for(ie=v.deltaWithOwnCommunity(M,O,q,R.get(E)||0,E),U=E,A=0;A<R.size;A++)C=R.dense[A],C!==E&&(Z=R.vals[A],re++,de=v.delta(M,O,q,Z,C),oe=h(U,E,C,de,ie),oe&&(ie=de,U=C));if(ie<0){if(U=v.isolate(M,O,q),U===E)continue}else{if(U===E)continue;v.move(M,O,q,U)}w=!0,K++}Re.push(K),T=w||T}T&&v.zoomOut()}var ee={index:v,deltaComputations:re,nodesVisited:te,moves:ne};return ee}function b(f,y,x,v){if(!n(x))throw new Error("graphology-communities-louvain: the given graph is not a valid graphology instance.");var _=t(x);if(_==="mixed")throw new Error("graphology-communities-louvain: cannot run the algorithm on a true mixed graph.");v=r(v,u);var T=0;if(x.size===0){if(f){x.forEachNode(function(D){x.setNodeAttribute(D,v.nodeCommunityAttribute,T++)});return}var w={};return x.forEachNode(function(D){w[D]=T++}),y?{communities:w,count:x.order,deltaComputations:0,dendrogram:null,level:0,modularity:NaN,moves:null,nodesVisited:0,resolution:v.resolution}:w}var E=_==="undirected"?g:p,C=E(y,x,v),R=C.index;if(!y){if(f){R.assign(v.nodeCommunityAttribute);return}return R.collect()}var G={count:R.C,deltaComputations:C.deltaComputations,dendrogram:R.dendrogram,level:R.level,modularity:R.modularity(),moves:C.moves,nodesVisited:C.nodesVisited,resolution:v.resolution};return f?(R.assign(v.nodeCommunityAttribute),G):(G.communities=R.collect(),G)}var m=b.bind(null,!1,!1);return m.assign=b.bind(null,!0,!1),m.detailed=b.bind(null,!1,!0),m.defaults=u,Ir=m,Ir}var gf=ff();const pf=la(gf);var Fr,Ji;function vf(){if(Ji)return Fr;Ji=1;var r=0,n=1,t=2,e=3,a=4,i=5,s=6,o=7,l=8,u=9,d=0,c=1,h=2,g=0,p=1,b=2,m=3,f=4,y=5,x=6,v=7,_=8,T=3,w=10,E=3,C=9,R=10;return Fr=function(D,S,N){var z,L,A,F,P,M,$,j,O,q,Z=S.length,U=N.length,ie=D.adjustSizes,oe=D.barnesHutTheta*D.barnesHutTheta,de,re,te,ne,Re,K,ee,B=[];for(A=0;A<Z;A+=w)S[A+a]=S[A+t],S[A+i]=S[A+e],S[A+t]=0,S[A+e]=0;if(D.outboundAttractionDistribution){for(de=0,A=0;A<Z;A+=w)de+=S[A+s];de/=Z/w}if(D.barnesHutOptimize){var De=1/0,ve=-1/0,ge=1/0,H=-1/0,se,he,me;for(A=0;A<Z;A+=w)De=Math.min(De,S[A+r]),ve=Math.max(ve,S[A+r]),ge=Math.min(ge,S[A+n]),H=Math.max(H,S[A+n]);var le=ve-De,Ae=H-ge;for(le>Ae?(ge-=(le-Ae)/2,H=ge+le):(De-=(Ae-le)/2,ve=De+Ae),B[0+g]=-1,B[0+p]=(De+ve)/2,B[0+b]=(ge+H)/2,B[0+m]=Math.max(ve-De,H-ge),B[0+f]=-1,B[0+y]=-1,B[0+x]=0,B[0+v]=0,B[0+_]=0,z=1,A=0;A<Z;A+=w)for(L=0,me=T;;)if(B[L+y]>=0){S[A+r]<B[L+p]?S[A+n]<B[L+b]?se=B[L+y]:se=B[L+y]+C:S[A+n]<B[L+b]?se=B[L+y]+C*2:se=B[L+y]+C*3,B[L+v]=(B[L+v]*B[L+x]+S[A+r]*S[A+s])/(B[L+x]+S[A+s]),B[L+_]=(B[L+_]*B[L+x]+S[A+n]*S[A+s])/(B[L+x]+S[A+s]),B[L+x]+=S[A+s],L=se;continue}else if(B[L+g]<0){B[L+g]=A;break}else{if(B[L+y]=z*C,j=B[L+m]/2,O=B[L+y],B[O+g]=-1,B[O+p]=B[L+p]-j,B[O+b]=B[L+b]-j,B[O+m]=j,B[O+f]=O+C,B[O+y]=-1,B[O+x]=0,B[O+v]=0,B[O+_]=0,O+=C,B[O+g]=-1,B[O+p]=B[L+p]-j,B[O+b]=B[L+b]+j,B[O+m]=j,B[O+f]=O+C,B[O+y]=-1,B[O+x]=0,B[O+v]=0,B[O+_]=0,O+=C,B[O+g]=-1,B[O+p]=B[L+p]+j,B[O+b]=B[L+b]-j,B[O+m]=j,B[O+f]=O+C,B[O+y]=-1,B[O+x]=0,B[O+v]=0,B[O+_]=0,O+=C,B[O+g]=-1,B[O+p]=B[L+p]+j,B[O+b]=B[L+b]+j,B[O+m]=j,B[O+f]=B[L+f],B[O+y]=-1,B[O+x]=0,B[O+v]=0,B[O+_]=0,z+=4,S[B[L+g]+r]<B[L+p]?S[B[L+g]+n]<B[L+b]?se=B[L+y]:se=B[L+y]+C:S[B[L+g]+n]<B[L+b]?se=B[L+y]+C*2:se=B[L+y]+C*3,B[L+x]=S[B[L+g]+s],B[L+v]=S[B[L+g]+r],B[L+_]=S[B[L+g]+n],B[se+g]=B[L+g],B[L+g]=-1,S[A+r]<B[L+p]?S[A+n]<B[L+b]?he=B[L+y]:he=B[L+y]+C:S[A+n]<B[L+b]?he=B[L+y]+C*2:he=B[L+y]+C*3,se===he)if(me--){L=se;continue}else{me=T;break}B[he+g]=A;break}}if(D.barnesHutOptimize)for(re=D.scalingRatio,A=0;A<Z;A+=w)for(L=0;;)if(B[L+y]>=0)if(K=Math.pow(S[A+r]-B[L+v],2)+Math.pow(S[A+n]-B[L+_],2),q=B[L+m],4*q*q/K<oe){if(te=S[A+r]-B[L+v],ne=S[A+n]-B[L+_],ie===!0?K>0?(ee=re*S[A+s]*B[L+x]/K,S[A+t]+=te*ee,S[A+e]+=ne*ee):K<0&&(ee=-re*S[A+s]*B[L+x]/Math.sqrt(K),S[A+t]+=te*ee,S[A+e]+=ne*ee):K>0&&(ee=re*S[A+s]*B[L+x]/K,S[A+t]+=te*ee,S[A+e]+=ne*ee),L=B[L+f],L<0)break;continue}else{L=B[L+y];continue}else{if(M=B[L+g],M>=0&&M!==A&&(te=S[A+r]-S[M+r],ne=S[A+n]-S[M+n],K=te*te+ne*ne,ie===!0?K>0?(ee=re*S[A+s]*S[M+s]/K,S[A+t]+=te*ee,S[A+e]+=ne*ee):K<0&&(ee=-re*S[A+s]*S[M+s]/Math.sqrt(K),S[A+t]+=te*ee,S[A+e]+=ne*ee):K>0&&(ee=re*S[A+s]*S[M+s]/K,S[A+t]+=te*ee,S[A+e]+=ne*ee)),L=B[L+f],L<0)break;continue}else for(re=D.scalingRatio,F=0;F<Z;F+=w)for(P=0;P<F;P+=w)te=S[F+r]-S[P+r],ne=S[F+n]-S[P+n],ie===!0?(K=Math.sqrt(te*te+ne*ne)-S[F+l]-S[P+l],K>0?(ee=re*S[F+s]*S[P+s]/K/K,S[F+t]+=te*ee,S[F+e]+=ne*ee,S[P+t]-=te*ee,S[P+e]-=ne*ee):K<0&&(ee=100*re*S[F+s]*S[P+s],S[F+t]+=te*ee,S[F+e]+=ne*ee,S[P+t]-=te*ee,S[P+e]-=ne*ee)):(K=Math.sqrt(te*te+ne*ne),K>0&&(ee=re*S[F+s]*S[P+s]/K/K,S[F+t]+=te*ee,S[F+e]+=ne*ee,S[P+t]-=te*ee,S[P+e]-=ne*ee));for(O=D.gravity/D.scalingRatio,re=D.scalingRatio,A=0;A<Z;A+=w)ee=0,te=S[A+r],ne=S[A+n],K=Math.sqrt(Math.pow(te,2)+Math.pow(ne,2)),D.strongGravityMode?K>0&&(ee=re*S[A+s]*O):K>0&&(ee=re*S[A+s]*O/K),S[A+t]-=te*ee,S[A+e]-=ne*ee;for(re=1*(D.outboundAttractionDistribution?de:1),$=0;$<U;$+=E)F=N[$+d],P=N[$+c],j=N[$+h],Re=Math.pow(j,D.edgeWeightInfluence),te=S[F+r]-S[P+r],ne=S[F+n]-S[P+n],ie===!0?(K=Math.sqrt(te*te+ne*ne)-S[F+l]-S[P+l],D.linLogMode?D.outboundAttractionDistribution?K>0&&(ee=-re*Re*Math.log(1+K)/K/S[F+s]):K>0&&(ee=-re*Re*Math.log(1+K)/K):D.outboundAttractionDistribution?K>0&&(ee=-re*Re/S[F+s]):K>0&&(ee=-re*Re)):(K=Math.sqrt(Math.pow(te,2)+Math.pow(ne,2)),D.linLogMode?D.outboundAttractionDistribution?K>0&&(ee=-re*Re*Math.log(1+K)/K/S[F+s]):K>0&&(ee=-re*Re*Math.log(1+K)/K):D.outboundAttractionDistribution?(K=1,ee=-re*Re/S[F+s]):(K=1,ee=-re*Re)),K>0&&(S[F+t]+=te*ee,S[F+e]+=ne*ee,S[P+t]-=te*ee,S[P+e]-=ne*ee);var st,Ue,fe,pe,Ee,Me;if(ie===!0)for(A=0;A<Z;A+=w)S[A+u]!==1&&(st=Math.sqrt(Math.pow(S[A+t],2)+Math.pow(S[A+e],2)),st>R&&(S[A+t]=S[A+t]*R/st,S[A+e]=S[A+e]*R/st),Ue=S[A+s]*Math.sqrt((S[A+a]-S[A+t])*(S[A+a]-S[A+t])+(S[A+i]-S[A+e])*(S[A+i]-S[A+e])),fe=Math.sqrt((S[A+a]+S[A+t])*(S[A+a]+S[A+t])+(S[A+i]+S[A+e])*(S[A+i]+S[A+e]))/2,pe=.1*Math.log(1+fe)/(1+Math.sqrt(Ue)),Ee=S[A+r]+S[A+t]*(pe/D.slowDown),S[A+r]=Ee,Me=S[A+n]+S[A+e]*(pe/D.slowDown),S[A+n]=Me);else for(A=0;A<Z;A+=w)S[A+u]!==1&&(Ue=S[A+s]*Math.sqrt((S[A+a]-S[A+t])*(S[A+a]-S[A+t])+(S[A+i]-S[A+e])*(S[A+i]-S[A+e])),fe=Math.sqrt((S[A+a]+S[A+t])*(S[A+a]+S[A+t])+(S[A+i]+S[A+e])*(S[A+i]+S[A+e]))/2,pe=S[A+o]*Math.log(1+fe)/(1+Math.sqrt(Ue)),S[A+o]=Math.min(1,Math.sqrt(pe*(Math.pow(S[A+t],2)+Math.pow(S[A+e],2))/(1+Math.sqrt(Ue)))),Ee=S[A+r]+S[A+t]*(pe/D.slowDown),S[A+r]=Ee,Me=S[A+n]+S[A+e]*(pe/D.slowDown),S[A+n]=Me);return{}},Fr}var gt={},eo;function mf(){if(eo)return gt;eo=1;var r=10,n=3;return gt.assign=function(t){t=t||{};var e=Array.prototype.slice.call(arguments).slice(1),a,i,s;for(a=0,s=e.length;a<s;a++)if(e[a])for(i in e[a])t[i]=e[a][i];return t},gt.validateSettings=function(t){return"linLogMode"in t&&typeof t.linLogMode!="boolean"?{message:"the `linLogMode` setting should be a boolean."}:"outboundAttractionDistribution"in t&&typeof t.outboundAttractionDistribution!="boolean"?{message:"the `outboundAttractionDistribution` setting should be a boolean."}:"adjustSizes"in t&&typeof t.adjustSizes!="boolean"?{message:"the `adjustSizes` setting should be a boolean."}:"edgeWeightInfluence"in t&&typeof t.edgeWeightInfluence!="number"?{message:"the `edgeWeightInfluence` setting should be a number."}:"scalingRatio"in t&&!(typeof t.scalingRatio=="number"&&t.scalingRatio>=0)?{message:"the `scalingRatio` setting should be a number >= 0."}:"strongGravityMode"in t&&typeof t.strongGravityMode!="boolean"?{message:"the `strongGravityMode` setting should be a boolean."}:"gravity"in t&&!(typeof t.gravity=="number"&&t.gravity>=0)?{message:"the `gravity` setting should be a number >= 0."}:"slowDown"in t&&!(typeof t.slowDown=="number"||t.slowDown>=0)?{message:"the `slowDown` setting should be a number >= 0."}:"barnesHutOptimize"in t&&typeof t.barnesHutOptimize!="boolean"?{message:"the `barnesHutOptimize` setting should be a boolean."}:"barnesHutTheta"in t&&!(typeof t.barnesHutTheta=="number"&&t.barnesHutTheta>=0)?{message:"the `barnesHutTheta` setting should be a number >= 0."}:null},gt.graphToByteArrays=function(t,e){var a=t.order,i=t.size,s={},o,l=new Float32Array(a*r),u=new Float32Array(i*n);return o=0,t.forEachNode(function(d,c){s[d]=o,l[o]=c.x,l[o+1]=c.y,l[o+2]=0,l[o+3]=0,l[o+4]=0,l[o+5]=0,l[o+6]=1,l[o+7]=1,l[o+8]=c.size||1,l[o+9]=c.fixed?1:0,o+=r}),o=0,t.forEachEdge(function(d,c,h,g,p,b,m){var f=s[h],y=s[g],x=e(d,c,h,g,p,b,m);l[f+6]+=x,l[y+6]+=x,u[o]=f,u[o+1]=y,u[o+2]=x,o+=n}),{nodes:l,edges:u}},gt.assignLayoutChanges=function(t,e,a){var i=0;t.updateEachNodeAttributes(function(s,o){return o.x=e[i],o.y=e[i+1],i+=r,a?a(s,o):o})},gt.readGraphPositions=function(t,e){var a=0;t.forEachNode(function(i,s){e[a]=s.x,e[a+1]=s.y,a+=r})},gt.collectLayoutChanges=function(t,e,a){for(var i=t.nodes(),s={},o=0,l=0,u=e.length;o<u;o+=r){if(a){var d=Object.assign({},t.getNodeAttributes(i[l]));d.x=e[o],d.y=e[o+1],d=a(i[l],d),s[i[l]]={x:d.x,y:d.y}}else s[i[l]]={x:e[o],y:e[o+1]};l++}return s},gt.createWorker=function(e){var a=window.URL||window.webkitURL,i=e.toString(),s=a.createObjectURL(new Blob(["("+i+").call(this);"],{type:"text/javascript"})),o=new Worker(s);return a.revokeObjectURL(s),o},gt}var Nr,to;function bf(){return to||(to=1,Nr={linLogMode:!1,outboundAttractionDistribution:!1,adjustSizes:!1,edgeWeightInfluence:1,scalingRatio:1,strongGravityMode:!1,gravity:1,slowDown:1,barnesHutOptimize:!1,barnesHutTheta:.5}),Nr}var Gr,no;function yf(){if(no)return Gr;no=1;var r=ir(),n=Ss().createEdgeWeightGetter,t=vf(),e=mf(),a=bf();function i(l,u,d){if(!r(u))throw new Error("graphology-layout-forceatlas2: the given graph is not a valid graphology instance.");typeof d=="number"&&(d={iterations:d});var c=d.iterations;if(typeof c!="number")throw new Error("graphology-layout-forceatlas2: invalid number of iterations.");if(c<=0)throw new Error("graphology-layout-forceatlas2: you should provide a positive number of iterations.");var h=n("getEdgeWeight"in d?d.getEdgeWeight:"weight").fromEntry,g=typeof d.outputReducer=="function"?d.outputReducer:null,p=e.assign({},a,d.settings),b=e.validateSettings(p);if(b)throw new Error("graphology-layout-forceatlas2: "+b.message);var m=e.graphToByteArrays(u,h),f;for(f=0;f<c;f++)t(p,m.nodes,m.edges);if(l){e.assignLayoutChanges(u,m.nodes,g);return}return e.collectLayoutChanges(u,m.nodes)}function s(l){var u=typeof l=="number"?l:l.order;return{barnesHutOptimize:u>2e3,strongGravityMode:!0,gravity:.05,scalingRatio:10,slowDown:1+Math.log(u)}}var o=i.bind(null,!1);return o.assign=i.bind(null,!0),o.inferSettings=s,Gr=o,Gr}var xf=yf();const _f=la(xf);function Es(r){let n=2166136261;for(let t=0;t<r.length;t+=1)n^=r.charCodeAt(t),n=Math.imul(n,16777619);return(n>>>0)/4294967295}function zr(r,n=14){const t=r.replace(/\s+/g," ").trim();return t.length<=n?t:`${t.slice(0,n-1)}…`}function Tf(r,n){if(n.length<2)return!1;const t=new Map;for(const i of r)i.domain_id&&t.set(i.domain_id,(t.get(i.domain_id)??0)+1);if(t.size<2)return!1;let e=0,a=0;for(const i of t.values())i>=3&&(e+=1),i<=1&&(a+=1);return e<2?!1:a<=Math.max(4,Math.floor(t.size*.4))}function Sf(r,n,t){const e=new Map;for(const d of n)e.set(d.id,d);const a=[],i=[];for(const d of n)r.hasNode(d.id)&&(r.degree(d.id)>0?a.push(d.id):i.push(d.id));const s={},o={},l=[];if(Tf(n.map(d=>({domain_id:d.domainId??null})),t)){const d=new Map,c=new Map;t.forEach((p,b)=>{d.set(p.id,b%6),c.set(p.id,p.name)});const h=new Map;for(const p of n){if(!r.hasNode(p.id))continue;const b=p.domainId&&c.has(p.domainId)?p.domainId:"unassigned",m=d.get(b)??5;s[p.id]=b,o[p.id]=m,h.set(b,(h.get(b)??0)+1)}return[...h.entries()].sort((p,b)=>b[1]-p[1]).forEach(([p,b],m)=>{l.push({id:p,label:p==="unassigned"?"未归类概念":c.get(p)??p,paletteIdx:d.get(p)??m%6,count:b,source:"domain",isIsolatedGroup:!1})}),{communities:l,nodeCommunityId:s,nodePaletteIdx:o,connectedCount:a.length,isolatedCount:i.length}}if(a.length>0){const d=new Set(a),c=new Te({type:"undirected",multi:!1});for(const x of a)c.addNode(x);r.forEachEdge((x,v,_,T)=>{d.has(_)&&d.has(T)&&_!==T&&(c.hasEdge(_,T)||c.addEdge(_,T))});let h={};if(c.size>0)try{h=pf(c,{resolution:.9})}catch{h={}}const g=new Map;for(const x of a){const v=h[x]??0,_=g.get(v)??[];_.push(x),g.set(v,_)}const p=[...g.entries()].sort((x,v)=>v[1].length-x[1].length),b=p.length>10,m=new Map;let f=0;for(const[,x]of p)if(b&&(x.length<=4||f>=10)){const v=e.get(x[0]),_=v?.sourceGraphId||"misc",T=v?.sourceGraphTitle,w=`louvain-micro-${_}`,E=m.get(w);E?E.members.push(...x):m.set(w,{members:[...x],fallbackLabel:T?`${zr(T,11)} · 关联片段`:"关联微簇"})}else{const v=`louvain-${f}`;f+=1,m.set(v,{members:[...x]})}[...m.entries()].sort((x,v)=>v[1].members.length-x[1].members.length).forEach(([x,v],_)=>{const T=_%6;let w=v.fallbackLabel||`主题簇 ${_+1}`;if(!v.fallbackLabel){let E=-1;for(const C of v.members){const R=e.get(C),G=r.degree(C)*3+(R?.mentions??1);G>E&&R?.label&&(E=G,w=`${zr(R.label,12)} 簇`)}}for(const E of v.members)s[E]=x,o[E]=T;l.push({id:x,label:w,paletteIdx:T,count:v.members.length,source:"louvain",isIsolatedGroup:!1})})}if(i.length>0){const d=new Map;for(const g of i){const p=e.get(g),b=p?.sourceGraphId||"unassigned",m=p?.sourceGraphTitle?`${zr(p.sourceGraphTitle,12)} · 待连线`:"待连线概念",f=d.get(b);f?f.members.push(g):d.set(b,{title:m,members:[g]})}const c=[...d.entries()].sort((g,p)=>p[1].members.length-g[1].members.length),h=l.length;c.forEach(([g,p],b)=>{const m=`isolated-${g}`,f=(h+b)%6;for(const y of p.members)s[y]=m,o[y]=f;l.push({id:m,label:p.title,paletteIdx:f,count:p.members.length,source:"isolated",isIsolatedGroup:!0})})}return{communities:l,nodeCommunityId:s,nodePaletteIdx:o,connectedCount:a.length,isolatedCount:i.length}}function Ef(r,n,t,e=10){const a=n.length;if(!(a<2))for(let i=0;i<e;i+=1){let s=!1;for(let o=0;o<a;o+=1){const l=n[o],u=r.get(l),d=t.get(l)??6;for(let c=o+1;c<a;c+=1){const h=n[c],g=r.get(h),p=t.get(h)??6,b=d+p;let m=g.x-u.x,f=g.y-u.y,y=m*m+f*f;if(y>=b*b)continue;if(s=!0,y<1e-6){const w=Es(`${l}:${h}`)*Math.PI*2;m=Math.cos(w)*.1,f=Math.sin(w)*.1,y=m*m+f*f}const x=Math.sqrt(y),v=(b-x)*.48,_=m/x,T=f/x;u.x-=_*v,u.y-=T*v,g.x+=_*v,g.y+=T*v}}if(!s)break}}function wf(r,n){const t=r.nodes();if(t.length===0)return 100;if(t.length===1)return r.setNodeAttribute(t[0],"x",0),r.setNodeAttribute(t[0],"y",0),60;const e=new Set,a=[],i=[];for(const p of t){if(e.has(p))continue;if(r.degree(p)===0){e.add(p),i.push(p);continue}const b=[],m=[p];for(e.add(p);m.length>0;){const f=m.shift();b.push(f);for(const y of r.neighbors(f))e.has(y)||(e.add(y),m.push(y))}a.push(b)}a.sort((p,b)=>b.length-p.length);const s=[],o=new Map,l=Math.PI*(3-Math.sqrt(5));for(const p of a){const b=new Map,m=new Map;if(p.length===2)b.set(p[0],{x:-12,y:0}),b.set(p[1],{x:12,y:0});else{const E=new Te({type:"undirected",multi:!1}),C=new Set(p),R=new Map;for(const S of p){const N=n[S]||"default";R.has(N)||R.set(N,R.size)}const G=Math.max(1,R.size);p.forEach((S,N)=>{const z=r.degree(S),L=n[S]||"default",F=(R.get(L)??0)/G*Math.PI*2,P=10+Math.sqrt(N+1)*11,M=F+N*l*.35+Es(S)*.4;E.addNode(S,{x:Math.cos(M)*P,y:Math.sin(M)*P}),m.set(S,6.2+Math.min(8,Math.sqrt(z)*2.1))}),r.forEachEdge((S,N,z,L)=>{C.has(z)&&C.has(L)&&z!==L&&(E.hasEdge(z,L)||E.addEdge(z,L))});const D=p.length>120?130:p.length>35?160:180;_f.assign(E,{iterations:D,settings:{gravity:p.length<=14?1.15:.72,scalingRatio:p.length<=14?12:15+Math.sqrt(p.length)*1.8,barnesHutOptimize:p.length>90,strongGravityMode:!1,slowDown:1.5,adjustSizes:!1,outboundAttractionDistribution:!0}}),E.forEachNode((S,N)=>{b.set(S,{x:Number.isFinite(N.x)?N.x:0,y:Number.isFinite(N.y)?N.y:0})}),Ef(b,p,m,p.length>100?8:14)}let f=0,y=0;for(const E of b.values())f+=E.x,y+=E.y;const x=f/p.length,v=y/p.length;let _=14;for(const E of b.values()){E.x-=x,E.y-=v;const C=Math.hypot(E.x,E.y)+9;C>_&&(_=C)}let T=0,w=0;if(s.length>0){const E=p.length<=2?12:16,C=s[0].radius,R=Math.max(18,Math.min(34,C*.14));let G=!1;for(let D=1;D<=4500;D+=1){const S=D*l+s.length*.37,N=_+E+Math.sqrt(D)*R,z=Math.cos(S)*N,L=Math.sin(S)*N;let A=!1;for(const F of s){const P=F.radius+_+E;if(Math.hypot(z-F.cx,L-F.cy)<P){A=!0;break}}if(!A){T=z,w=L,G=!0;break}}if(!G){let D=C;for(const z of s){const L=Math.hypot(z.cx,z.cy)+z.radius;L>D&&(D=L)}const S=s.length*l,N=D+_+E;T=Math.cos(S)*N,w=Math.sin(S)*N}}if(p.length===2&&(T!==0||w!==0)){const E=Math.atan2(w,T)+Math.PI/2;b.set(p[0],{x:Math.cos(E)*10,y:Math.sin(E)*10}),b.set(p[1],{x:-Math.cos(E)*10,y:-Math.sin(E)*10})}s.push({cx:T,cy:w,radius:_});for(const[E,C]of b.entries())o.set(E,{x:T+C.x,y:w+C.y})}let u=0;if(o.size>0){let p=1/0,b=-1/0,m=1/0,f=-1/0;for(const v of o.values())v.x<p&&(p=v.x),v.x>b&&(b=v.x),v.y<m&&(m=v.y),v.y>f&&(f=v.y);const y=(p+b)/2,x=(m+f)/2;for(const v of o.values()){v.x-=y,v.y-=x;const _=Math.hypot(v.x,v.y);_>u&&(u=_)}}if(i.length>0){const p=new Map;for(const m of i){const f=n[m]||"isolated-unassigned",y=p.get(f)??[];y.push(m),p.set(f,y)}const b=[...p.entries()].sort((m,f)=>f[1].length-m[1].length);if(o.size===0){let m=0;for(const[,f]of b)for(const y of f){const x=14+Math.sqrt(m+1)*14,v=m*l;o.set(y,{x:Math.cos(v)*x,y:Math.sin(v)*x}),m+=1}}else{const m=i.length,f=Math.max(u+36,70),y=16;let x=-Math.PI*.75;for(const[,v]of b){const _=v.length/m,T=b.length>1?.14:0,w=Math.max(.28,_*(Math.PI*2-T*b.length));let E=v.length,C=0,R=0;for(;E>0;){const G=f+R*y,D=Math.max(y,G*w),S=Math.max(1,Math.floor(D/y)),N=Math.min(E,S);for(let z=0;z<N;z+=1){const L=v[C],A=N===1?.5:z/(N-1),F=x+A*w;o.set(L,{x:Math.cos(F)*G,y:Math.sin(F)*G}),C+=1}E-=N,R+=1}x+=w+T}}}let d=1/0,c=-1/0,h=1/0,g=-1/0;for(const[p,b]of o.entries())r.setNodeAttribute(p,"x",b.x),r.setNodeAttribute(p,"y",b.y),b.x<d&&(d=b.x),b.x>c&&(c=b.x),b.y<h&&(h=b.y),b.y>g&&(g=b.y);return Number.isFinite(d)&&Number.isFinite(c)?Math.max(24,c-d,g-h):100}function ro(r,n){return typeof r=="number"?r:(_e(r)==="object"&&r!==null&&"attribute"in r,n)}function Af(r){var n={},t=n.cornerRadius,e=n.rotation,a=ro(t,0),i=ro(e,0),s=`
`.concat(es,`
float sdf_diamond(vec2 uv, float size, float cornerRadius, float rotation) {
  // Apply rotation if needed
  vec2 p = uv;
  if (rotation != 0.0) {
    p = rotate2D(rotation) * p;
  }

  // Diamond SDF - using rhombus formula from Inigo Quilez
  // https://iquilezles.org/articles/distfunctions2d/
  // For a diamond (square rotated 45°), b = (size, size)
  vec2 b = vec2(size, -size);
  p = abs(p);
  float h = clamp((dot(b, p) + b.y * b.y) / dot(b, b), 0.0, 1.0);
  p -= b * vec2(h, h - 1.0);
  float d = length(p) * sign(p.x);

  // Apply corner radius if specified
  if (cornerRadius > 0.0) {
    d = d + cornerRadius;
  }

  return d;
}
`);return{name:"diamond",glsl:s,uniforms:[{name:"u_cornerRadius",type:"float",value:a},{name:"u_rotation",type:"float",value:i}],inradiusFactor:Math.SQRT1_2}}function Rf(r){var n={},t=n.segments,e=t===void 0?16:t,a=`
// Compute control point from curvature
// Control point is placed perpendicular to the midpoint of source-target line
vec2 computeControlPoint(vec2 source, vec2 target, float curvature) {
  vec2 midpoint = 0.5 * (source + target);
  vec2 delta = target - source;
  // Perpendicular direction (rotated 90 degrees)
  vec2 perp = vec2(-delta.y, delta.x);
  float len = length(perp);
  if (len < 0.0001) return midpoint;
  perp = perp / len;
  // Offset by curvature * edge length
  return midpoint + perp * curvature * len;
}

// Position at parameter t ∈ [0, 1]
vec2 path_curved_position(float t, vec2 source, vec2 target) {
  float curvature = v_curvature;
  vec2 control = computeControlPoint(source, target, curvature);
  float u = 1.0 - t;
  return u * u * source + 2.0 * u * t * control + t * t * target;
}

// Derivative of quadratic Bezier (for efficient arc length computation)
vec2 path_curved_derivative(float t, vec2 source, vec2 target) {
  float curvature = v_curvature;
  vec2 control = computeControlPoint(source, target, curvature);
  // B'(t) = 2(1-t)(P1-P0) + 2t(P2-P1)
  return 2.0 * (1.0 - t) * (control - source) + 2.0 * t * (target - control);
}

// Approximate arc length using 5-point Gauss-Legendre quadrature
float path_curved_length(vec2 source, vec2 target) {
  // Gauss-Legendre 5-point weights and abscissae
  const float x1 = 0.9061798459, x2 = 0.5384693101;
  const float w1 = 0.2369268850, w2 = 0.4786286705, w3 = 0.5688888889;

  // Transform from [-1,1] to [0,1]: t = 0.5 * (x + 1)
  float t1a = 0.5 * (-x1 + 1.0), t1b = 0.5 * (x1 + 1.0);
  float t2a = 0.5 * (-x2 + 1.0), t2b = 0.5 * (x2 + 1.0);

  // Evaluate derivative magnitudes at sample points
  float d1a = length(path_curved_derivative(t1a, source, target));
  float d1b = length(path_curved_derivative(t1b, source, target));
  float d2a = length(path_curved_derivative(t2a, source, target));
  float d2b = length(path_curved_derivative(t2b, source, target));
  float d3 = length(path_curved_derivative(0.5, source, target));

  // Sum weighted samples (factor of 0.5 for interval transformation)
  return 0.5 * (w1 * (d1a + d1b) + w2 * (d2a + d2b) + w3 * d3);
}
`;return{name:"curved",segments:e,glsl:a,uniforms:[],attributes:[{name:"curvature",size:1,type:WebGL2RenderingContext.FLOAT}],variables:{curvature:{type:"number",default:0}},spread:{variable:"curvature",compute:function(s,o,l){return(s-(o-1)/2)*l}}}}function Df(r){var n=r??{},t=n.lengthRatio,e=t===void 0?5:t,a=n.widthRatio,i=a===void 0?4:a,s=n.margin,o=s===void 0?0:s,l=`
// Arrow SDF: triangle with base at x=0, tip at x=lengthRatio
// uv.x: 0 (base) to lengthRatio (tip), uv.y: [-halfW, +halfW]
// Returns signed distance (negative inside, positive outside)
float extremity_arrow(vec2 uv, float lengthRatio, float widthRatio) {
  float x = uv.x;
  float y = abs(uv.y);
  float halfW = widthRatio * 0.5;

  // Past the tip: euclidean distance to tip point
  if (x > lengthRatio) {
    return length(vec2(x - lengthRatio, y));
  }

  // Back edge: signed distance to x=0 line
  float backDist = -x;

  // Side edge: signed distance to sloped triangle edge
  float clampedX = max(0.0, x);
  float maxY = halfW * (1.0 - clampedX / lengthRatio);
  float sideDist = y - maxY;

  // Convex shape SDF = max of half-plane distances
  return max(backDist, sideDist);
}
`;return{name:"arrow",glsl:l,length:e,widthFactor:i,margin:o,uniforms:[],attributes:[]}}function na(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function Cf(r){if(Array.isArray(r))return na(r)}function kf(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function Lf(r,n){if(r){if(typeof r=="string")return na(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?na(r,n):void 0}}function Pf(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Vt(r){return Cf(r)||kf(r)||Lf(r)||Pf()}function er(r){"@babel/helpers - typeof";return er=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(n){return typeof n}:function(n){return n&&typeof Symbol=="function"&&n.constructor===Symbol&&n!==Symbol.prototype?"symbol":typeof n},er(r)}function ra(r){return er(r)==="object"&&r!==null&&"attribute"in r}function ws(r){return typeof r=="string"}function Kn(r){return er(r)==="object"&&r!==null&&"attribute"in r}function If(r){var n=r.filter(function(m){return m.fill}).length,t=Le(n||1),e=r.flatMap(function(m,f){if(m.fill)return[];var y=m.size,x=m.mode,v=x==="pixels",_;return Kn(y)?_="v_borderSize_".concat(f+1):_=Le(typeof y=="number"?y:0),v?["  float borderSize_".concat(f+1," = ").concat(_," * context.pixelToUV;")]:["  float borderSize_".concat(f+1," = context.shapeHalfSize * ").concat(_,";")]}).join(`
`),a=r.flatMap(function(m,f){return m.fill?[]:["borderSize_".concat(f+1)]}).join(" + "),i=a||"0.0",s=r.flatMap(function(m,f){return m.fill?["  float borderSize_".concat(f+1," = fillBorderSize;")]:[]}).join(`
`),o=r.map(function(m,f){return"  float boundary_".concat(f+1," = boundary_").concat(f," - borderSize_").concat(f+1,";")}).join(`
`),l=r.map(function(m,f){var y=m.color;return ra(y)?"  vec4 borderColor_".concat(f+1," = v_borderColor_").concat(f+1,";"):"  vec4 borderColor_".concat(f+1," = u_borderColor_").concat(f+1,";")}).join(`
`),u=r.map(function(m,f){return"  borderColor_".concat(f+1,`.a *= bias;
  if (borderSize_`).concat(f+1," <= 2.0 * context.aaWidth) { borderColor_").concat(f+1," = ").concat(f===0?"borderColor_1":"borderColor_".concat(f),"; }")}).join(`
`),d=r.map(function(m,f){return f===0?`if (context.sdf > boundary_1) {
    color = borderColor_1;
  } else `:"if (context.sdf > boundary_".concat(f,` - 2.0 * context.aaWidth) {
    color = mix(borderColor_`).concat(f+1,", borderColor_").concat(f,", (context.sdf - boundary_").concat(f,` + 2.0 * context.aaWidth) / (2.0 * context.aaWidth));
  } else if (context.sdf > boundary_`).concat(f+1,`) {
    color = borderColor_`).concat(f+1,`;
  } else `)}).join(""),c=[].concat(Vt(r.flatMap(function(m,f){var y=m.color;return ra(y)?["vec4 v_borderColor_".concat(f+1)]:[]})),Vt(r.flatMap(function(m,f){var y=m.size;return Kn(y)?["float v_borderSize_".concat(f+1)]:[]}))),h=r.flatMap(function(m,f){var y=m.color;return ws(y)?["vec4 u_borderColor_".concat(f+1)]:[]}),g=[].concat(Vt(c),Vt(h)).join(", "),p=Kn(r[0].size),b=`
vec4 layer_border(`.concat(g,`) {
  const float bias = 255.0 / 254.0;

  // Calculate border sizes (using context.shapeSize and context.pixelSize)
`).concat(e,`
`).concat(p?`
  // Early return if first border size is effectively zero (layer disabled)
  if (borderSize_1 <= context.aaWidth) {
    return vec4(0.0);
  }
`:"",`
  // Calculate fill border size (distribute remaining space)
  // Use inradiusFactor to get actual shape depth from the bounding size
  // For circle/square (inradiusFactor=1.0), this equals shapeSize
  // For triangle (inradiusFactor=0.5), this is half of shapeSize
  float shapeDepth = context.shapeSize * context.inradiusFactor;
  float fillBorderSize = (shapeDepth - (`).concat(i,")) / ").concat(t,`;
`).concat(s,`

  // Calculate cumulative boundaries (from outside to inside in SDF space)
  float boundary_0 = 0.0;  // Shape edge at context.sdf=0
`).concat(o,`

  // Set up colors
`).concat(l,`
`).concat(u,`

  // Select color based on SDF position with antialiasing
  // Note: outer edge AA (context.sdf > 0 transition) is handled by the composed generator's smoothstep
  vec4 color = vec4(0.0);
  `).concat(d,"{ color = borderColor_").concat(r.length,`; }

  return color;
}
`);return b}function Ff(r){var n,t=(n=r?.borders)!==null&&n!==void 0?n:[];if(t.length===0)return{name:"border",uniforms:[],attributes:[],glsl:"vec4 layer_border() { return vec4(0.0); }"};var e=WebGL2RenderingContext,a=e.UNSIGNED_BYTE,i=e.FLOAT,s=t.flatMap(function(l,u){var d=l.color;return ws(d)?[{name:"u_borderColor_".concat(u+1),type:"vec4",value:_u(d)}]:[]}),o=[].concat(Vt(t.flatMap(function(l,u){var d=l.color;return ra(d)?[{name:"borderColor_".concat(u+1),size:4,type:a,normalized:!0,source:d.attribute,defaultValue:d.default}]:[]})),Vt(t.flatMap(function(l,u){var d=l.size;return Kn(d)?[{name:"borderSize_".concat(u+1),size:1,type:i,source:d.attribute,defaultValue:d.default}]:[]})));return{name:"border",uniforms:s,attributes:o,glsl:If(t)}}function aa(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function Nf(r){if(Array.isArray(r))return aa(r)}function Gf(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function As(r,n){if(r){if(typeof r=="string")return aa(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?aa(r,n):void 0}}function zf(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function ao(r){return Nf(r)||Gf(r)||As(r)||zf()}function Rs(r,n){if(!(r instanceof n))throw new TypeError("Cannot call a class as a function")}function Mf(r,n){if(typeof r!="object"||!r)return r;var t=r[Symbol.toPrimitive];if(t!==void 0){var e=t.call(r,n);if(typeof e!="object")return e;throw new TypeError("@@toPrimitive must return a primitive value.")}return(n==="string"?String:Number)(r)}function Ds(r){var n=Mf(r,"string");return typeof n=="symbol"?n:n+""}function Wf(r,n){for(var t=0;t<n.length;t++){var e=n[t];e.enumerable=e.enumerable||!1,e.configurable=!0,"value"in e&&(e.writable=!0),Object.defineProperty(r,Ds(e.key),e)}}function Cs(r,n,t){return n&&Wf(r.prototype,n),Object.defineProperty(r,"prototype",{writable:!1}),r}function tr(r){return tr=Object.setPrototypeOf?Object.getPrototypeOf.bind():function(n){return n.__proto__||Object.getPrototypeOf(n)},tr(r)}function ks(){try{var r=!Boolean.prototype.valueOf.call(Reflect.construct(Boolean,[],function(){}))}catch{}return(ks=function(){return!!r})()}function Bf(r){if(r===void 0)throw new ReferenceError("this hasn't been initialised - super() hasn't been called");return r}function Of(r,n){if(n&&(typeof n=="object"||typeof n=="function"))return n;if(n!==void 0)throw new TypeError("Derived constructors may only return object or undefined");return Bf(r)}function Ls(r,n,t){return n=tr(n),Of(r,ks()?Reflect.construct(n,t||[],tr(r).constructor):n.apply(r,t))}function ia(r,n){return ia=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(t,e){return t.__proto__=e,t},ia(r,n)}function Ps(r,n){if(typeof n!="function"&&n!==null)throw new TypeError("Super expression must either be null or a function");r.prototype=Object.create(n&&n.prototype,{constructor:{value:r,writable:!0,configurable:!0}}),Object.defineProperty(r,"prototype",{writable:!1}),n&&ia(r,n)}function Uf(){var r=`#version 300 es
in vec2 a_position;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
  `;return r}var oa=[-1,1,1,1,-1,-1,1,-1],jf=new Float32Array(oa),Hf=(function(r){function n(t,e,a){var i;Rs(this,n),i=Ls(this,n,[t,e,a]),i.verticesCount=oa.length/2;var s=i.normalProgram.buffer;return t.bindBuffer(t.ARRAY_BUFFER,s),t.bufferData(t.ARRAY_BUFFER,jf,t.STATIC_DRAW),t.bindBuffer(t.ARRAY_BUFFER,null),i}return Ps(n,r),Cs(n,[{key:"getDefinition",value:function(){var e=this.getCustomLayerDefinition(),a=e.FRAGMENT_SHADER_SOURCE,i=e.CAMERA_UNIFORMS,s=e.DATA_UNIFORMS;return{UNIFORMS:[].concat(ao(i),ao(s)),FRAGMENT_SHADER_SOURCE:a,VERTEX_SHADER_SOURCE:Uf(),VERTICES:4,METHOD:WebGL2RenderingContext.TRIANGLE_STRIP,ATTRIBUTES:[{name:"a_position",size:2,type:WebGL2RenderingContext.FLOAT}]}}},{key:"hasNothingToRender",value:function(){return!1}},{key:"setUniforms",value:function(e,a){this.setCameraUniforms(e,a)}},{key:"cacheData",value:function(){var e=this.normalProgram.gl;e.useProgram(this.normalProgram.program),this.cacheDataUniforms(this.normalProgram)}},{key:"render",value:function(e){this.bindProgram(this.normalProgram),this.renderProgram(e,this.normalProgram),this.unbindProgram(this.normalProgram)}},{key:"drawWebGL",value:function(e,a){var i=a.gl;i.drawArrays(e,0,oa.length/2)}},{key:"bindProgram",value:function(e){var a=this,i=e.gl,s=e.buffer;i.bindBuffer(i.ARRAY_BUFFER,s);var o=0;this.ATTRIBUTES.forEach(function(l){return o+=a.bindAttribute(l,e,o)})}}])})(St),$f=0;function Vf(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:"webgl-layer-".concat($f++);return n.addCustomLayerProgram(e,r,function(a){return new t(a,null,n)}),function(){return n.removeCustomLayerProgram(e)}}function qf(r,n,t){return(n=Ds(n))in r?Object.defineProperty(r,n,{value:t,enumerable:!0,configurable:!0,writable:!0}):r[n]=t,r}function Xf(r){if(Array.isArray(r))return r}function Yf(r,n){var t=r==null?null:typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(t!=null){var e,a,i,s,o=[],l=!0,u=!1;try{if(i=(t=t.call(r)).next,n!==0)for(;!(l=(e=i.call(t)).done)&&(o.push(e.value),o.length!==n);l=!0);}catch(d){u=!0,a=d}finally{try{if(!l&&t.return!=null&&(s=t.return(),Object(s)!==s))return}finally{if(u)throw a}}return o}}function Kf(){throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function io(r,n){return Xf(r)||Yf(r,n)||As(r,n)||Kf()}function oo(r,n){var t=Object.keys(r);if(Object.getOwnPropertySymbols){var e=Object.getOwnPropertySymbols(r);n&&(e=e.filter(function(a){return Object.getOwnPropertyDescriptor(r,a).enumerable})),t.push.apply(t,e)}return t}function so(r){for(var n=1;n<arguments.length;n++){var t=arguments[n]!=null?arguments[n]:{};n%2?oo(Object(t),!0).forEach(function(e){qf(r,e,t[e])}):Object.getOwnPropertyDescriptors?Object.defineProperties(r,Object.getOwnPropertyDescriptors(t)):oo(Object(t)).forEach(function(e){Object.defineProperty(r,e,Object.getOwnPropertyDescriptor(t,e))})}return r}function Zf(){return`#version 300 es
precision mediump float;

uniform vec4 u_color;

out vec4 fragColor;

void main() {
  // Premultiply alpha to match sigma's (ONE, ONE_MINUS_SRC_ALPHA) blend mode
  fragColor = vec4(u_color.rgb * u_color.a, u_color.a);
}
`}var Qf={color:"rgba(255, 255, 255, 0.5)"};function Jf(r){var n=so(so({},Qf),r||{}),t=n.color,e=It(t),a=io(e,4),i=a[0],s=a[1],o=a[2],l=a[3],u=(function(d){function c(){return Rs(this,c),Ls(this,c,arguments)}return Ps(c,d),Cs(c,[{key:"getCustomLayerDefinition",value:function(){return{FRAGMENT_SHADER_SOURCE:Zf(),DATA_UNIFORMS:[],CAMERA_UNIFORMS:["u_color"]}}},{key:"cacheDataUniforms",value:function(g){}},{key:"setCameraUniforms",value:function(g,p){var b=p.gl,m=p.uniformLocations;b.uniform4f(m.u_color,i/255,s/255,o/255,l/255)}}])})(Hf);return u.setColor=function(d){var c=It(d),h=io(c,4);i=h[0],s=h[1],o=h[2],l=h[3]},u}const lo={0:"#1e56a0",1:"#0f766e",2:"#d97706",3:"#7c3aed",4:"#0284c7",5:"#be185d"},uo={0:"#60a5fa",1:"#34d399",2:"#fbbf24",3:"#c4b5fd",4:"#38bdf8",5:"#fb7185"},Zn={directed:"#3b82f6",undirected:"#8b5cf6"},Mr='Inter, "Noto Sans SC", "PingFang SC", system-ui, sans-serif',eg=new Set(["prerequisite","causality","causal","depends_on","depends","supports","support","derives","extends","part_of","contains","precedes","leads_to","explains","example"]);function tg(r,n){return typeof n=="boolean"?n:r?eg.has(r.toLowerCase()):!1}function co(r){return r.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;")}function ng(r,n=18){const t=r.replace(/\s+/g," ").trim();return t.length<=n?t:`${t.slice(0,n-1)}…`}function jn(r,n){return r<=36?{tier:0,labelDensity:1.4,labelRenderedSizeThreshold:3}:n>=.85?{tier:1,labelDensity:.24,labelRenderedSizeThreshold:r>100?9:6}:n>=.48?{tier:2,labelDensity:.78,labelRenderedSizeThreshold:5.5}:{tier:3,labelDensity:2,labelRenderedSizeThreshold:2.5}}const rg={hub:"跨资料枢纽",settled:"已沉淀",collected:"已收录"};function Wr(r,n){return r>=2||n>=3?"hub":"collected"}function Br(r,n,t,e){return[r||void 0,rg[n],`${t} 次出现`,e>0?`${e} 条连线`:void 0].filter(Boolean).join(" · ")}function Or(r,n){switch(r){case"hub":return{borderColor:n?"#fbbf24":"#d97706",borderSize:.19,dotColor:n?"#fbbf24":"#d97706"};case"settled":return{borderColor:n?"#34d399":"#0d9488",borderSize:.15,dotColor:n?"#34d399":"#0d9488"};default:return{borderColor:n?"#333845":"#d6dbe5",borderSize:.11,dotColor:n?"#6b7280":"#8b92a1"}}}const ag=ae.forwardRef(function({data:n,dark:t,domainFilter:e,edgeKindFilter:a="all",egoDepth:i=1,timelapseVisibleIds:s=null,timelapseHighlightId:o=null,query:l,selectedId:u,pathNodeIds:d,pathEdgeIds:c,insightTierById:h,onSelect:g,onCommunitiesChange:p,onConceptCommunityMapChange:b,onFallbackList:m},f){const y=ae.useRef(null),x=ae.useRef(null),v=ae.useRef(null),_=ae.useRef(null),[T,w]=ae.useState(null),[E,C]=ae.useState(null),R=ae.useRef(g);R.current=g;const G=ae.useRef(s);G.current=s;const D=t?uo:lo,S=t?"#15171c":"#f5f4f0",N=t?"#1b1d23":"#ffffff",z=t?"#f2f0ea":"#17181c",L=ae.useRef(t);L.current=t;const A=ae.useRef(z);A.current=z;const F=ae.useMemo(()=>{const U=new Map;for(const ie of n.concepts)U.set(ie.id,ie);return U},[n.concepts]),{graph:P,rawCommunities:M,minScore:$,maxScore:j,graphSpan:O}=ae.useMemo(()=>{const U=new Te({type:"directed",multi:!1}),ie=n.concepts,oe=n.links,de=n.domains,re=new Map;de.forEach(H=>{re.set(H.id,H.name)});const te=L.current,ne=te?uo:lo,Re=te?"#1b1d23":"#ffffff";ie.forEach((H,se)=>{const he=H.mention_count??1,me=H.source_graph_title||(H.domain_id?re.get(H.domain_id):void 0)||"",le=Wr(he,0),Ae=Or(le,te);U.addNode(H.id,{x:0,y:0,score:1,rank:se,label:ng(H.canonical_label,18),fullLabel:H.canonical_label,sourceTag:me,metaText:Br(me,le,he,0),modularityClass:0,communityId:H.domain_id||"unassigned",domainId:H.domain_id||"unassigned",degree:0,mentions:he,insightTier:le,color:ne[0],surfaceColor:Re,statusDotColor:Ae.dotColor,borderColor:Ae.borderColor,borderSize:Ae.borderSize})});const K=new Set;for(const H of oe){if(!U.hasNode(H.from_concept)||!U.hasNode(H.to_concept)||H.from_concept===H.to_concept)continue;const se=`${H.from_concept}__${H.to_concept}`;if(K.has(se))continue;K.add(se);const he=tg(H.relation_type,H.directed==null?void 0:!!H.directed);U.addEdgeWithKey(H.id,H.from_concept,H.to_concept,{edgeKind:he?"directed":"undirected",relationType:H.relation_type||"related",label:ho(H.relation_type||"related"),linkId:H.id})}const ee=Sf(U,ie.map(H=>({id:H.id,label:H.canonical_label,domainId:H.domain_id??null,sourceGraphId:H.source_graph_id??null,sourceGraphTitle:H.source_graph_title??null,mentions:H.mention_count??1})),de);U.forEachNode(H=>{const se=ee.nodeCommunityId[H]??"unassigned",he=ee.nodePaletteIdx[H]??0;U.setNodeAttribute(H,"communityId",se),U.setNodeAttribute(H,"modularityClass",he),U.setNodeAttribute(H,"color",ne[he%6])});let B=1/0,De=-1/0;U.forEachNode((H,se)=>{const he=U.degree(H),me=(he>0?3.5:0)+he*1.65+Math.log1p(Math.max(0,se.mentions))*1.4,le=Wr(se.mentions,he),Ae=Or(le,te);U.setNodeAttribute(H,"degree",he),U.setNodeAttribute(H,"score",me),U.setNodeAttribute(H,"insightTier",le),U.setNodeAttribute(H,"statusDotColor",Ae.dotColor),U.setNodeAttribute(H,"borderColor",Ae.borderColor),U.setNodeAttribute(H,"borderSize",Ae.borderSize),U.setNodeAttribute(H,"metaText",Br(se.sourceTag,le,se.mentions,he)),me<B&&(B=me),me>De&&(De=me)}),Number.isFinite(B)||(B=0),(!Number.isFinite(De)||De<=B)&&(De=B+1),U.nodes().sort((H,se)=>{const he=U.getNodeAttributes(H),me=U.getNodeAttributes(se);return(me.degree>0?1:0)!=(he.degree>0?1:0)?me.degree>0?1:-1:me.score!==he.score?me.score-he.score:me.degree!==he.degree?me.degree-he.degree:me.mentions!==he.mentions?me.mentions-he.mentions:H.localeCompare(se)}).forEach((H,se)=>{U.setNodeAttribute(H,"rank",se)});const ge=wf(U,ee.nodeCommunityId);return{graph:U,rawCommunities:ee.communities,minScore:B,maxScore:De,graphSpan:ge}},[n]),{communities:q,conceptCommunityMap:Z}=ae.useMemo(()=>{const U=M.map(de=>({id:de.id,label:de.label,color:D[de.paletteIdx%6],count:de.count,source:de.source,isIsolatedGroup:de.isIsolatedGroup})),ie=new Map;for(const de of U)ie.set(de.id,de);const oe={};return P.forEachNode((de,re)=>{const te=ie.get(re.communityId);te&&(oe[de]={id:te.id,label:te.label,color:te.color})}),{communities:U,conceptCommunityMap:oe}},[M,P,D]);return ae.useEffect(()=>{p?.(q)},[q,p]),ae.useEffect(()=>{b?.(Z)},[Z,b]),ae.useEffect(()=>{const U=y.current;if(!U)return;C(null);const oe=document.createElement("canvas").getContext("2d");function de({attributes:fe}){const pe=String(fe.metaText||"").trim();if(!pe)return null;const Ee=A.current,Me=typeof fe.statusDotColor=="string"&&fe.statusDotColor?fe.statusDotColor:Ee,Gt=11;let $e=pe.length*10+22;return oe&&(oe.font=`${Gt}px ${Mr}`,$e=Math.ceil(oe.measureText(pe).width)+22),{type:"svg",svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${$e}" height="19">
            <circle cx="6" cy="9.5" r="3" fill="${co(Me)}" />
            <text x="14" y="13" font-family='${Mr}' font-size="${Gt}" fill="${Ee}" opacity="0.82">${co(pe)}</text>
          </svg>`}}const re=P.order>80?.78:P.order>30?.94:1.15,te=O*.0085*re,ne=O*.025*re,Re=O*.0022*re,K=O*.0046*re,ee=()=>new sf(P,U,{customNodeState:{status:"normal"},customEdgeState:{status:"normal"},customGraphState:{hasActiveSubgraph:!1,isDark:L.current},primitives:{depthLayers:["edges","nodes","overlay","activeEdges","activeNodes","focusedNodes"],nodes:{shapes:[Af()],variables:{borderColor:{type:"color",default:"#ffffff"},borderSize:{type:"number",default:.11},surfaceColor:{type:"color",default:"#ffffff"}},layers:[zo(),Ff({borders:[{size:{attribute:"borderSize",default:.11},color:{attribute:"borderColor",default:"#ffffff"},mode:"relative"},{size:.07,color:{attribute:"surfaceColor",default:"#ffffff"},mode:"relative"},{size:0,fill:!0,color:{attribute:"color"}}]})],labelAttachments:{conceptMeta:de}},edges:{paths:[Mo(),Rf(),Wo()],extremities:[Df({lengthRatio:6,widthRatio:4})],layers:[tn()]}},styles:{stage:{background:"transparent"},nodes:[Ja.nodes,{color:{attribute:"color"},labelFont:Mr,labelSize:12,labelColor:"#17181c",backdropColor:"#ffffff",backdropBorderColor:"#ded5c4",backdropBorderWidth:1,backdropCornerRadius:10,backdropShadowColor:"rgba(42, 32, 18, 0.12)",backdropLabelPadding:10,labelBackgroundColor:"#ffffffcc",labelBackgroundPadding:3,size:{attribute:"score",min:te,max:ne,minValue:$,maxValue:j}},{when:(fe,pe,{isDark:Ee})=>!!Ee,then:{labelColor:"#f2f0ea",backdropColor:"#1b1d23",backdropBorderColor:"#3b352c",backdropShadowColor:"rgba(0, 0, 0, 0.42)",labelBackgroundColor:"#1b1d23cc"}},{matchState:"status",cases:{normal:{depth:"nodes"},active:{depth:"activeNodes"}}},{when:(fe,{status:pe},{hasActiveSubgraph:Ee})=>!!Ee&&pe==="active",then:{labelVisibility:"visible"}},{when:(fe,{isHovered:pe,isHighlighted:Ee})=>pe||Ee,then:{depth:"focusedNodes",labelVisibility:"visible",labelAttachment:"conceptMeta",backdropVisibility:"visible"}},{when:(fe,{status:pe},{hasActiveSubgraph:Ee})=>Ee&&pe==="normal",then:{labelVisibility:"hidden"}}],edges:[Ja.edges,{depth:"edges",path:"straight",parallelPath:"curved",selfLoopPath:"loop",opacity:.3,size:Re,color:{attribute:"edgeKind",dict:Zn}},{when:(fe,pe,{isDark:Ee})=>!!Ee,then:{opacity:.36}},{matchData:"edgeKind",cases:{directed:{head:"arrow"}}},{matchState:"status",cases:{direct:{depth:"activeEdges",opacity:1,size:K},indirect:{depth:"activeEdges",opacity:.5,size:K*.85},path:{depth:"activeEdges",opacity:1,size:K*1.35,color:"#1d4ed8"}}},{when:(fe,{status:pe},{isDark:Ee})=>pe==="path"&&!!Ee,then:{color:"#60a5fa"}}]},settings:{itemSizesReference:"positions",renderLabels:!0,renderEdgeLabels:P.size<=60,labelDensity:jn(P.order,1).labelDensity,labelGridCellSize:112,labelRenderedSizeThreshold:jn(P.order,1).labelRenderedSizeThreshold,stagePadding:68,minCameraRatio:.05,maxCameraRatio:4.5,allowInvalidContainer:!0}});let B;try{B=ee()}catch(fe){C(fe instanceof Error?fe.message:"WebGL 星图渲染初始化失败");return}const De=L.current?"#15171c":"#f5f4f0",ve=Jf({color:`${De}00`});Vf("overlay",B,ve),v.current=B,_.current=ve;let ge=jn(P.order,B.getCamera().getState().ratio).tier;const H=()=>{const fe=B.getCamera().getState().ratio,pe=jn(P.order,fe);pe.tier!==ge&&(ge=pe.tier,B.setSettings({labelDensity:pe.labelDensity,labelRenderedSizeThreshold:pe.labelRenderedSizeThreshold}))},se=()=>{const fe=x.current;if(!fe)return;const pe=B.getCamera().getState().ratio,Ee=G.current,Me=new Map;P.forEachNode((We,je)=>{if(Ee&&!Ee.has(We))return;const tt=B.getNodeDisplayData(We);if(!tt)return;const Et=Me.get(je.communityId)??[];Et.push({x:tt.x,y:tt.y}),Me.set(je.communityId,Et)});const Gt=fe.querySelectorAll("[data-cluster-wm]"),$e=[];Gt.forEach(We=>{const je=We.dataset.clusterWm||"",tt=Me.get(je);if(!tt||tt.length<4||pe<.42){We.style.opacity="0";return}const Et=tt.map(ke=>ke.x).sort((ke,wt)=>ke-wt),zt=tt.map(ke=>ke.y).sort((ke,wt)=>ke-wt),Mt=Et[Math.floor(Et.length/2)],Ve=zt[Math.min(zt.length-1,Math.floor(zt.length*.88))],nt=B.graphToViewport({x:Mt,y:Ve}),He=Math.round(nt.x),an=Math.round(nt.y-26),ze=Math.max(48,Math.ceil((We.offsetWidth||100)/2)+8),Wt=Math.max(24,(We.offsetHeight||22)+8),Se={x1:He-ze,y1:an-Wt,x2:He+ze,y2:an};if($e.some(ke=>!(Se.x2<ke.x1||Se.x1>ke.x2||Se.y2<ke.y1||Se.y1>ke.y2))){We.style.opacity="0";return}$e.push(Se),We.style.transform=`translate3d(${He}px, ${an}px, 0) translate(-50%, -100%)`,We.style.opacity=pe<.6?"0.48":"0.84"})},he=({node:fe})=>{const pe=F.get(fe)??null;R.current(pe)},me=()=>{R.current(null)},le=({node:fe})=>{w(fe),U.style.cursor="pointer"},Ae=()=>{w(null),U.style.cursor="grab"},st=fe=>{fe.preventDefault(),C("浏览器 WebGL 上下文已暂停")};B.on("clickNode",he),B.on("clickStage",me),B.on("enterNode",le),B.on("leaveNode",Ae),B.on("afterRender",se),B.getCamera().on("updated",H),H(),se();const Ue=U.querySelectorAll("canvas");return Ue.forEach(fe=>fe.addEventListener("webglcontextlost",st)),()=>{Ue.forEach(fe=>fe.removeEventListener("webglcontextlost",st)),B.kill(),v.current=null,_.current=null}},[P,$,j,O,F]),ae.useEffect(()=>{P.forEachNode((ie,oe)=>{const de=h?.[ie]??Wr(oe.mentions,oe.degree),re=Or(de,t),te=D[oe.modularityClass%6],ne=Br(oe.sourceTag,de,oe.mentions,oe.degree);oe.insightTier!==de&&P.setNodeAttribute(ie,"insightTier",de),oe.color!==te&&P.setNodeAttribute(ie,"color",te),oe.surfaceColor!==N&&P.setNodeAttribute(ie,"surfaceColor",N),oe.borderColor!==re.borderColor&&P.setNodeAttribute(ie,"borderColor",re.borderColor),oe.borderSize!==re.borderSize&&P.setNodeAttribute(ie,"borderSize",re.borderSize),oe.statusDotColor!==re.dotColor&&P.setNodeAttribute(ie,"statusDotColor",re.dotColor),oe.metaText!==ne&&P.setNodeAttribute(ie,"metaText",ne)});const U=v.current;U&&(U.setGraphState({isDark:t}),U.refresh({skipIndexation:!0}))},[P,t,D,N,h]),ae.useEffect(()=>{const U=v.current,ie=_.current;if(!U||!ie)return;const oe=l.trim().toLowerCase(),de=d.length>0,re=new Set(d),te=new Set(c),ne=T||u,Re=e!=="all",K=a!=="all",ee=!!oe,B=s!==null,De=!!(ne||de||Re||K||ee||B);if(B&&s)P.forEachNode(ve=>{const ge=s.has(ve);U.setNodeState(ve,{status:ge?"active":"normal",isHighlighted:!!(o&&ve===o&&ge)})}),P.forEachEdge((ve,ge,H,se)=>{const me=(!K||ge.edgeKind===a)&&s.has(H)&&s.has(se);U.setEdgeState(ve,{status:me?"direct":"normal"})});else if(de)P.forEachNode(ve=>{const ge=re.has(ve);U.setNodeState(ve,{status:ge?"active":"normal",isHighlighted:ge})}),P.forEachEdge((ve,ge,H,se)=>{const he=te.has(ge.linkId)||re.has(H)&&re.has(se);U.setEdgeState(ve,{status:he?"path":"normal"})});else if(ne&&P.hasNode(ne)){const ve=new Set(P.neighbors(ne)),ge=new Set([ne,...ve]);if(i===2)for(const H of ve)for(const se of P.neighbors(H))ge.add(se);P.forEachNode(H=>{const se=ge.has(H);U.setNodeState(H,{status:se?"active":"normal",isHighlighted:H===u})}),P.forEachEdge((H,se,he,me)=>{if(K&&se.edgeKind!==a){U.setEdgeState(H,{status:"normal"});return}let le="normal";he===ne||me===ne?le="direct":ge.has(he)&&ge.has(me)&&(le="indirect"),U.setEdgeState(H,{status:le})})}else if(Re||ee||K){const ve=new Set,ge=new Set;K&&P.forEachEdge((H,se,he,me)=>{se.edgeKind===a&&(ge.add(he),ge.add(me))}),P.forEachNode((H,se)=>{const he=!Re||se.communityId===e||se.domainId===e,me=!ee||(se.fullLabel||se.label).toLowerCase().includes(oe),le=!K||ge.has(H),Ae=he&&me&&le;Ae&&ve.add(H),U.setNodeState(H,{status:Ae?"active":"normal",isHighlighted:ee&&Ae})}),P.forEachEdge((H,se,he,me)=>{const Ae=(!K||se.edgeKind===a)&&ve.has(he)&&ve.has(me);U.setEdgeState(H,{status:Ae?K?"direct":"indirect":"normal"})})}else P.forEachNode(ve=>{U.setNodeState(ve,{status:"normal",isHighlighted:!1})}),P.forEachEdge(ve=>{U.setEdgeState(ve,{status:"normal"})});ie.setColor(De?`${S}cc`:`${S}00`),U.setGraphState({hasActiveSubgraph:De})},[P,T,u,e,a,i,s,o,l,d,c,S]),ae.useImperativeHandle(f,()=>({zoomIn:()=>{v.current?.getCamera().zoomIn({duration:Cn(240),factor:1.5})},zoomOut:()=>{v.current?.getCamera().zoomOut({duration:Cn(240),factor:1.5})},fit:()=>{v.current?.getCamera().reset({duration:Cn(320)})},focus:U=>{const ie=v.current;if(!ie)return;const oe=ie.getNodeDisplayData(U);oe&&ie.getCamera().animate({x:oe.x,y:oe.y,ratio:.36},{duration:Cn(420)})}}),[]),E?k.jsxs("div",{className:"h-full w-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-[var(--bg-app)]",children:[k.jsx("p",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"当前环境暂不支持 WebGL 星图渲染"}),k.jsx("p",{className:"text-xs text-[var(--ink-muted)] max-w-sm",children:E}),m?k.jsx("button",{type:"button",onClick:m,className:"px-4 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity",children:"切换至列表视图"}):null]}):k.jsxs("div",{className:"w-full h-full relative overflow-hidden",children:[k.jsx("div",{ref:y,"aria-label":"概念星图 WebGL 画布","data-sigma-canvas":"true",className:"w-full h-full relative select-none cursor-grab active:cursor-grabbing",style:{backgroundColor:S}}),k.jsx("div",{ref:x,"aria-hidden":"true",className:"pointer-events-none absolute inset-0 overflow-hidden",children:q.filter(U=>!U.isIsolatedGroup&&!U.id.startsWith("louvain-micro-")&&U.count>=4).slice(0,7).map(U=>k.jsxs("span",{"data-cluster-wm":U.id,className:"reader-serif pointer-events-none select-none absolute left-0 top-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs tracking-widest whitespace-nowrap transition-opacity duration-200",style:{opacity:0,backgroundColor:t?"rgba(27, 29, 35, 0.72)":"rgba(245, 244, 240, 0.78)",color:t?"#d8cfc0":"#564c40",border:`1px solid ${U.color}38`},children:[k.jsx("i",{className:"h-1.5 w-1.5 rotate-45 shrink-0",style:{backgroundColor:U.color}}),k.jsx("span",{children:U.label})]},U.id))})]})});function Ur(r){const{mentionCount:n,sourceCount:t,degree:e,noteCiteCount:a,inCuratedBoard:i}=r,s=a>0||i,o=(t??n)>=2||e>=3;if(s){const l=a>0&&i?`已被 ${a} 条随记双链引用，并纳入线索白板沉淀。`:a>0?`已被 ${a} 条随记通过 [[双链]] 引用沉淀。`:"已纳入线索白板并形成整理结构，可结合原文继续深挖。";return{tier:"settled",badgeLabel:"已沉淀",shortLabel:"已沉淀",badgeVariant:"success",mentionCount:n,sourceCount:t,degree:e,noteCiteCount:a,inCuratedBoard:i,hintText:l}}return o?{tier:"hub",badgeLabel:"跨资料枢纽·待整理",shortLabel:"待整理",badgeVariant:"warning",mentionCount:n,sourceCount:t,degree:e,noteCiteCount:a,inCuratedBoard:i,hintText:"跨多处脉络高频出现，建议通过随记双链或线索白板系统沉淀。"}:{tier:"collected",badgeLabel:"已收录",shortLabel:"已收录",badgeVariant:"neutral",mentionCount:n,sourceCount:t,degree:e,noteCiteCount:a,inCuratedBoard:i,hintText:"已收录入概念星图，可结合伴读追问来龙去脉或核对来源白板。"}}function Eg(){const[r,n]=Gs(),{data:t,isLoading:e,isError:a,error:i,refetch:s,isFetching:o}=zs(),{data:l=[]}=Ms(!1),u=cr(W=>W.resolvedTheme),d=cr(W=>W.setImportOpen),c=cr(W=>W.pushToast),h=Ws(W=>W.standaloneNotes),g=nl(W=>W.byGraph),p=r.get("concept"),{data:b,isLoading:m}=Bs(p),f=ae.useRef(null),[y,x]=ae.useState("all"),[v,_]=ae.useState(!1),[T,w]=ae.useState("all"),[E,C]=ae.useState(1),[R,G]=ae.useState(!1),[D,S]=ae.useState(!1),[N,z]=ae.useState(0),[L,A]=ae.useState(1),[F,P]=ae.useState(!0),[M,$]=ae.useState(""),[j,O]=ae.useState("canvas"),[q,Z]=ae.useState(!0),[U,ie]=ae.useState([]),[oe,de]=ae.useState({}),[re,te]=ae.useState(!1),[ne,Re]=ae.useState(""),[K,ee]=ae.useState(""),[B,De]=ae.useState(!1),[ve,ge]=ae.useState(""),[H,se]=ae.useState(null),[he,me]=ae.useState(!1),le=t?.concepts??[],Ae=t?.links??[],st=t?.domains??[],{connectedConceptIds:Ue,degreeByConceptId:fe}=ae.useMemo(()=>{const W=new Set(le.map(Ce=>Ce.id)),Q=new Set,be=new Map,Pe=new Set;for(const Ce of Ae)if(Ce.from_concept!==Ce.to_concept&&W.has(Ce.from_concept)&&W.has(Ce.to_concept)){const ft=`${Ce.from_concept}__${Ce.to_concept}`;if(Pe.has(ft))continue;Pe.add(ft),Q.add(Ce.from_concept),Q.add(Ce.to_concept),be.set(Ce.from_concept,(be.get(Ce.from_concept)??0)+1),be.set(Ce.to_concept,(be.get(Ce.to_concept)??0)+1)}return{connectedConceptIds:Q,degreeByConceptId:be}},[le,Ae]),{noteCiteCountByConceptId:pe,boardCitedConceptIds:Ee,curatedGraphIds:Me}=ae.useMemo(()=>{const W=new Map;for(const Pe of h){const Ce=new Set;for(const ft of Ia(Pe.body))ft.kind==="concept"&&Ce.add(ft.id);for(const ft of Ce)W.set(ft,(W.get(ft)??0)+1)}const Q=new Set,be=new Set;for(const[Pe,Ce]of Object.entries(g)){(Ce.groups.length>0||Ce.pinnedNotes.length>0||Ce.customEdges.length>0||Ce.stages.length>0||Object.keys(Ce.positions).length>0)&&be.add(Pe);for(const Ns of Ce.pinnedNotes)for(const Pa of Ia(Ns.body))Pa.kind==="concept"&&Q.add(Pa.id)}return{noteCiteCountByConceptId:W,boardCitedConceptIds:Q,curatedGraphIds:be}},[h,g]),Gt=ae.useMemo(()=>{const W={};for(const Q of le){const be=Ur({mentionCount:Q.mention_count??1,sourceCount:null,degree:fe.get(Q.id)??0,noteCiteCount:pe.get(Q.id)??0,inCuratedBoard:Ee.has(Q.id)||!!(Q.source_graph_id&&Me.has(Q.source_graph_id))});W[Q.id]=be.tier}return W},[le,fe,pe,Ee,Me]),$e=Ue.size,We=Math.max(0,le.length-$e),je=v&&$e>0&&We>0,tt=je?$e:le.length,Et=ae.useMemo(()=>t?je?{...t,concepts:t.concepts.filter(W=>Ue.has(W.id))}:t:null,[t,je,Ue]),zt=ae.useMemo(()=>le.map(W=>({value:W.id,label:W.canonical_label})),[le]),Mt=ae.useMemo(()=>{const W=new Map;for(const Q of st)W.set(Q.id,Q.name);return W},[st]),Ve=ae.useMemo(()=>[...le].sort((W,Q)=>{const be=W.created_at||"",Pe=Q.created_at||"";return be&&Pe&&be!==Pe?be.localeCompare(Pe):(Q.mention_count??0)-(W.mention_count??0)}),[le]),nt=ae.useMemo(()=>Ve.map(W=>W.id),[Ve]);ae.useEffect(()=>{if(!D||!R||nt.length===0)return;const W=Math.max(1,Math.ceil(nt.length/40)),Q=Math.round(190/L),be=window.setInterval(()=>{z(Pe=>Pe>=nt.length?(S(!1),nt.length):Math.min(nt.length,Pe+W))},Q);return()=>window.clearInterval(be)},[D,R,nt.length,L]);const He=Ve.length>0?Math.min(Ve.length,Math.max(1,N)):0,an=ae.useMemo(()=>!R||He===0?null:new Set(nt.slice(0,He)),[R,nt,He]),ze=ae.useMemo(()=>!R||He===0?null:Ve[He-1]??null,[R,Ve,He]);ae.useEffect(()=>{!R||!F||!ze||f.current?.focus(ze.id)},[R,F,ze]);const Wt=ae.useMemo(()=>{if(!ze)return null;const W=oe[ze.id];if(W)return W;if(ze.domain_id){const Q=Mt.get(ze.domain_id);if(Q)return{label:Q,color:"var(--accent)"}}return null},[ze,oe,Mt]),Se=ae.useMemo(()=>le.find(W=>W.id===p)??null,[le,p]),Dn=ae.useMemo(()=>{if(!Se)return null;const W=oe[Se.id];if(W)return W;if(Se.domain_id){const Q=Mt.get(Se.domain_id);if(Q)return{label:Q,color:"var(--accent)"}}return null},[Se,oe,Mt]),ke=ae.useMemo(()=>{if(!Se)return null;const W=b?.mentions??[],Q=W.length>0?new Set(W.map(Pe=>Pe.source_id||Pe.graph_id)).size:null,be=Ee.has(Se.id)||!!(Se.source_graph_id&&Me.has(Se.source_graph_id))||W.some(Pe=>Me.has(Pe.graph_id));return Ur({mentionCount:b?.concept?.mention_count??Se.mention_count??W.length,sourceCount:Q,degree:fe.get(Se.id)??b?.links.length??0,noteCiteCount:pe.get(Se.id)??0,inCuratedBoard:be})},[Se,b,fe,pe,Ee,Me]),wt=ae.useMemo(()=>{const W=M.trim().toLowerCase();return le.filter(Q=>{if(je&&!Ue.has(Q.id))return!1;if(y!=="all"){if(y.startsWith("louvain-")||y.startsWith("isolated-")){const be=oe[Q.id];if(!be||be.id!==y)return!1}else if((Q.domain_id||"unassigned")!==y)return!1}return W?Q.canonical_label.toLowerCase().includes(W)||(Q.summary||Q.description||"").toLowerCase().includes(W):!0})},[le,oe,Ue,y,je,M]),La=ae.useMemo(()=>{const W=M.trim().toLowerCase();return W?le.filter(Q=>Q.canonical_label.toLowerCase().includes(W)).slice(0,6):[]},[le,M]),ht=ae.useCallback(W=>{const Q=new URLSearchParams(r);W?Q.set("concept",W.id):Q.delete("concept"),n(Q,{replace:!0}),W&&f.current?.focus(W.id)},[r,n]);ae.useEffect(()=>{if(!Se||re)return;const W=Q=>{if(Q.key!=="Escape"||Q.defaultPrevented)return;const be=Q.target;be&&(be.tagName==="INPUT"||be.tagName==="TEXTAREA"||be.isContentEditable)||ht(null)};return window.addEventListener("keydown",W),()=>window.removeEventListener("keydown",W)},[Se,re,ht]);const Is=async()=>{if(!ne||!K||ne===K){ge("请选择两个不同的起点和终点概念。");return}De(!0),ge("");try{const W=await Ma.conceptPath(ne,K);se({labels:W.path.map(Q=>Q.canonical_label),nodeIds:W.path.map(Q=>Q.id),edgeIds:W.relations.map(Q=>Q.id),explanation:W.explanation||""})}catch(W){se(null),ge(gr(W,"这两个概念之间暂未找到连通路径。"))}finally{De(!1)}},Fs=async()=>{me(!0);try{await Ma.galaxyDomainRefresh(),await s(),c({kind:"success",title:"已提交领域聚类刷新"})}catch(W){c({kind:"error",title:"领域刷新失败",description:gr(W)})}finally{me(!1)}};return k.jsx(tl,{children:k.jsxs("div",{className:"flex flex-col h-full min-h-0 overflow-hidden bg-[var(--bg-app)]",children:[k.jsx(Os,{title:"概念星图",subtitle:le.length>0?je?`已聚焦 ${$e} 关联概念 · ${Ae.length} 连线（已折叠 ${We} 待连线）`:`${le.length} 概念 · ${Ae.length} 连线`:void 0,center:le.length>0?k.jsx(Ba,{value:j,onValueChange:O,ariaLabel:"切换星图画布或列表视图",items:[{value:"canvas",label:"星图",icon:k.jsx(hr,{className:"h-3.5 w-3.5"})},{value:"list",label:"列表",icon:k.jsx(rl,{className:"h-3.5 w-3.5"})}]}):void 0,actions:le.length>0?k.jsxs(k.Fragment,{children:[$e>0&&We>0?k.jsxs(lt,{size:"sm",variant:je?"secondary":"ghost",onClick:()=>{_(W=>{const Q=!W;return Q&&y.startsWith("isolated-")&&x("all"),Q})},children:[k.jsx(hr,{className:"h-3.5 w-3.5"}),je?`显示待连线 (+${We})`:"仅看关联网络"]}):null,k.jsxs(Qs,{open:re,onOpenChange:te,children:[k.jsx(Js,{asChild:!0,children:k.jsxs(lt,{size:"sm",variant:re||H?"secondary":"ghost",disabled:le.length<2,children:[k.jsx(sl,{className:"h-3.5 w-3.5"}),"路径探索"]})}),k.jsxs(el,{align:"end",side:"bottom",sideOffset:8,className:"w-80 space-y-2.5",style:{maxWidth:"calc(100vw - 2rem)"},children:[k.jsxs("div",{className:"flex items-center justify-between",children:[k.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"概念最短路径探索"}),k.jsx("button",{type:"button","aria-label":"关闭路径探索",onClick:()=>te(!1),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:k.jsx(on,{className:"h-3.5 w-3.5"})})]}),k.jsxs("div",{className:"grid grid-cols-1 gap-2",children:[k.jsx(Wa,{ariaLabel:"起点概念",value:le.some(W=>W.id===ne)?ne:"",onValueChange:Re,options:zt,placeholder:"选择起点概念…"}),k.jsx(Wa,{ariaLabel:"终点概念",value:le.some(W=>W.id===K)?K:"",onValueChange:ee,options:zt,placeholder:"选择终点概念…"})]}),k.jsxs("div",{className:"flex items-center gap-2",children:[k.jsxs(lt,{size:"sm",variant:"primary",disabled:B,onClick:()=>{Is()},children:[B?k.jsx(fr,{className:"h-3 w-3 animate-spin"}):null,"查找路径"]}),H?k.jsx(lt,{size:"sm",variant:"ghost",onClick:()=>{se(null),ge("")},children:"清除高亮"}):null]}),ve?k.jsx("p",{className:"text-xs text-[var(--danger)]",children:ve}):null,H?k.jsxs("div",{className:"rounded-xl bg-[var(--accent-soft)] p-2.5 text-xs text-[var(--ink-secondary)]",children:[k.jsx("p",{className:"font-medium text-[var(--accent)]",children:H.labels.join(" → ")}),H.explanation?k.jsx("p",{className:"mt-1 text-xs leading-relaxed",children:H.explanation}):null]}):null]})]}),j==="canvas"?k.jsxs(lt,{size:"sm",variant:R?"secondary":"ghost",disabled:le.length<2,onClick:()=>{R?(G(!1),S(!1)):(ht(null),se(null),z(1),G(!0),S(!0))},children:[D?k.jsx(Oa,{className:"h-3.5 w-3.5"}):k.jsx(Ua,{className:"h-3.5 w-3.5"}),"生长回放"]}):null]}):void 0}),k.jsxs("div",{className:"flex-1 min-h-0 flex overflow-hidden",children:[k.jsxs("div",{className:"flex-1 min-w-0 h-full relative overflow-hidden",children:[e?k.jsxs("div",{className:"h-full flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]",children:[k.jsx(fr,{className:"h-4 w-4 animate-spin"}),"正在构建 WebGL 概念星图…"]}):a?k.jsx(Fa,{icon:k.jsx(Us,{className:"h-5 w-5 text-[var(--danger)]"}),title:"星图读取失败",description:gr(i),action:k.jsx(lt,{size:"sm",onClick:()=>{s()},children:"重试"})}):le.length===0?k.jsx("div",{className:"h-full flex items-center justify-center p-6",children:k.jsx(Fa,{illustration:k.jsx(Zs,{}),title:l.length>0?"概念星图尚未点亮":"还没有全局概念",description:l.length>0?`资料库已有 ${l.length} 份资料，尚未提取跨资料概念脉络。打开任意资料并点击顶栏「提取线索」，即可将核心概念与跨资料关联汇聚到星图中。`:"导入资料并生成知识脉络后，跨资料的概念网络会自动在这里汇聚成概念星图。",action:k.jsxs("div",{className:"flex flex-col items-center gap-3.5 max-w-xl",children:[l.length>0?k.jsx("div",{className:"flex flex-wrap items-center justify-center gap-1.5",children:l.slice(0,5).map(W=>{const Q=js(W);return k.jsxs(At,{to:`/sources/${encodeURIComponent(W.id)}`,className:"inline-flex items-center gap-1.5 max-w-48 h-7 px-2.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--accent)] text-xs text-[var(--ink-primary)] transition-colors",children:[k.jsx(sn,{className:"h-3 w-3 text-[var(--accent)] shrink-0"}),k.jsx("span",{className:"truncate",children:Q.displayTitle})]},W.id)})}):null,k.jsxs("div",{className:"flex flex-wrap items-center justify-center gap-2",children:[l.length>0?k.jsxs(At,{to:`/sources/${encodeURIComponent(l[0].id)}`,className:"inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity",children:[k.jsx(sn,{className:"h-3.5 w-3.5"}),"打开资料并提取线索"]}):k.jsxs(lt,{variant:"primary",size:"sm",onClick:()=>d(!0),children:[k.jsx(Na,{className:"h-3.5 w-3.5"}),"导入资料"]}),k.jsxs(At,{to:"/sources",className:"inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:["前往资料库",l.length>0?` (${l.length})`:""]}),k.jsx(At,{to:"/knowledge",className:"inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:"前往线索白板"})]})]})})}):j==="list"?k.jsxs("div",{className:"h-full overflow-y-auto py-6 px-4 sm:px-8 max-w-4xl mx-auto space-y-3",children:[k.jsxs("div",{className:"v2-paper-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5",children:[k.jsxs("label",{className:"relative flex-1 min-w-44",children:[k.jsx(Ga,{className:"h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"}),k.jsx("input",{value:M,onChange:W=>$(W.target.value),placeholder:"筛选列表中的概念或摘要…","aria-label":"筛选星图概念列表",className:"w-full h-8 pl-8 pr-7 rounded-full bg-[var(--bg-app)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"}),M?k.jsx("button",{type:"button","aria-label":"清空搜索",onClick:()=>$(""),className:"absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",children:k.jsx(on,{className:"h-3 w-3"})}):null]}),k.jsxs("div",{className:"flex flex-wrap items-center gap-1.5",children:[U.length>0?k.jsxs(k.Fragment,{children:[k.jsxs("button",{type:"button",onClick:()=>x("all"),className:Ke("px-2.5 py-1 rounded-full text-xs border transition-colors",y==="all"?"border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:["全部 ",le.length]}),U.slice(0,6).map(W=>{const Q=y===W.id;return k.jsxs("button",{type:"button",onClick:()=>x(Q?"all":W.id),className:Ke("inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs border transition-colors max-w-36",Q?"border-[var(--ink-primary)] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[k.jsx("i",{className:"h-2 w-2 rounded-full shrink-0",style:{backgroundColor:W.color}}),k.jsx("span",{className:"truncate",children:W.label})]},W.id)})]}):null,k.jsxs("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums pl-1",children:["共 ",wt.length," 项"]})]})]}),k.jsx("div",{className:"v2-paper-card rounded-2xl divide-y divide-[var(--border-default)] overflow-hidden",children:wt.length===0?k.jsx("div",{className:"px-5 py-10 text-center text-xs text-[var(--ink-muted)]",children:"没有匹配当前筛选条件的概念，可清空搜索或切回「全部」。"}):wt.map(W=>{const Q=W.id===p,be=Ur({mentionCount:W.mention_count??1,sourceCount:null,degree:fe.get(W.id)??0,noteCiteCount:pe.get(W.id)??0,inCuratedBoard:Ee.has(W.id)||!!(W.source_graph_id&&Me.has(W.source_graph_id))});return k.jsxs("button",{type:"button",onClick:()=>ht(W),className:Ke("w-full text-left px-5 py-3 flex items-center justify-between gap-3 transition-colors",Q?"bg-[var(--accent-soft)]":"hover:bg-[var(--bg-subtle)]"),children:[k.jsxs("div",{className:"min-w-0",children:[k.jsx("p",{className:"text-sm font-medium text-[var(--ink-primary)] truncate",children:W.canonical_label}),W.summary||W.description?k.jsx("p",{className:"mt-0.5 text-xs text-[var(--ink-secondary)] line-clamp-1",children:W.summary||W.description}):null]}),k.jsxs("div",{className:"flex items-center gap-2 shrink-0",children:[k.jsx(ln,{variant:be.badgeVariant,children:be.badgeLabel}),k.jsxs("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums",children:[be.degree," 连线 · ",be.mentionCount," 次出现"]})]})]},W.id)})})]}):k.jsx(ag,{ref:f,data:Et,dark:u==="dark",domainFilter:y,edgeKindFilter:T,egoDepth:E,timelapseVisibleIds:an,timelapseHighlightId:R?ze?.id??null:null,query:M,selectedId:p,pathNodeIds:H?.nodeIds??[],pathEdgeIds:H?.edgeIds??[],insightTierById:Gt,onSelect:ht,onCommunitiesChange:ie,onConceptCommunityMapChange:de,onFallbackList:()=>O("list")}),le.length>0&&j==="canvas"?k.jsxs("aside",{"aria-label":"星图图例与搜索",className:"absolute top-3 right-3 z-10 w-64 sm:w-72 v2-glass-bar rounded-2xl text-[var(--ink-primary)] overflow-hidden",style:{maxWidth:"calc(100vw - 1.75rem)"},children:[k.jsxs("div",{className:"px-3.5 py-2.5 flex items-center justify-between border-b border-[var(--border-default)]",children:[k.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"星图概览"}),k.jsxs("div",{className:"flex items-center gap-0.5",children:[k.jsx(rt,{label:"刷新领域聚类",side:"bottom",children:k.jsx("button",{type:"button","aria-label":"刷新领域聚类",disabled:he,onClick:()=>{Fs()},className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:k.jsx(sn,{className:Ke("h-3.5 w-3.5",he&&"animate-spin")})})}),k.jsx(rt,{label:"重新加载",side:"bottom",children:k.jsx("button",{type:"button","aria-label":"重新加载星图",disabled:o,onClick:()=>{s()},className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:k.jsx(Hs,{className:Ke("h-3.5 w-3.5",o&&"animate-spin")})})}),k.jsx(rt,{label:q?"折叠图例":"展开图例",side:"bottom",children:k.jsx("button",{type:"button","aria-label":q?"折叠图例":"展开图例",onClick:()=>Z(W=>!W),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:q?k.jsx($s,{className:"h-3.5 w-3.5"}):k.jsx(Vs,{className:"h-3.5 w-3.5"})})})]})]}),q?k.jsxs("div",{className:"p-3.5 space-y-3 text-xs",children:[k.jsxs("div",{className:"space-y-1",children:[k.jsxs("p",{className:"text-xs leading-relaxed text-[var(--ink-secondary)] tabular-nums",children:["共 ",k.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:tt})," 颗概念星辰、"," ",k.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:Ae.length})," 条脉络连线与"," ",k.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:U.length})," 片星域。"]}),We>0&&$e>0?k.jsxs("div",{className:"flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)] tabular-nums",children:[k.jsxs("span",{children:["关联网络 ",$e," · 待连线 ",We]}),k.jsx("button",{type:"button",onClick:()=>{_(W=>{const Q=!W;return Q&&y.startsWith("isolated-")&&x("all"),Q})},className:"text-[var(--accent)] hover:underline shrink-0",children:je?"展开全部":"仅看关联"})]}):null]}),k.jsxs("div",{className:"pt-2.5 border-t border-[var(--border-default)] space-y-2",children:[k.jsx("p",{className:"text-xs font-medium text-[var(--ink-muted)]",children:"星域与状态图例"}),k.jsxs("div",{className:"flex items-start gap-2",children:[k.jsx("span",{"aria-hidden":"true",className:"mt-1 inline-block h-3 w-3 rotate-45 border-2 border-[var(--ink-primary)] bg-transparent shrink-0"}),k.jsxs("div",{className:"leading-snug space-y-1",children:[k.jsx("p",{className:"font-medium text-[var(--ink-primary)]",children:"概念"}),k.jsx("p",{className:"text-xs text-[var(--ink-muted)]",children:"矿石色：领域 · 大小：连接度与出现频次"}),k.jsxs("div",{className:"flex flex-wrap items-center gap-2 pt-0.5 text-xs text-[var(--ink-secondary)]",children:[k.jsxs("span",{className:"inline-flex items-center gap-1",children:[k.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border-2 border-[var(--warn)] inline-block"}),"跨资料枢纽"]}),k.jsxs("span",{className:"inline-flex items-center gap-1",children:[k.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border-2 border-[var(--ok)] inline-block"}),"已沉淀"]}),k.jsxs("span",{className:"inline-flex items-center gap-1",children:[k.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border border-[var(--border-strong)] inline-block"}),"已收录"]})]})]})]}),U.length>0?k.jsxs("div",{className:"flex flex-wrap gap-1 pt-0.5 max-h-24 overflow-y-auto",children:[k.jsxs("button",{type:"button",onClick:()=>x("all"),className:Ke("px-2 py-0.5 rounded-full text-xs border transition-colors",y==="all"?"border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:["全部 ",tt]}),U.slice(0,10).map(W=>{const Q=y===W.id;return k.jsxs("button",{type:"button",onClick:()=>x(Q?"all":W.id),className:Ke("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors max-w-36",Q?"border-[var(--ink-primary)] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[k.jsx("i",{className:"h-2 w-2 rounded-full shrink-0",style:{backgroundColor:W.color}}),k.jsx("span",{className:"truncate",children:W.label}),k.jsx("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums",children:W.count})]},W.id)})]}):null]}),k.jsxs("div",{className:"pt-2.5 border-t border-[var(--border-default)] space-y-1.5",children:[k.jsxs("div",{className:"flex items-center justify-between",children:[k.jsx("p",{className:"text-xs font-medium text-[var(--ink-muted)]",children:"关系边筛选"}),T!=="all"?k.jsx("button",{type:"button",onClick:()=>w("all"),className:"text-xs text-[var(--accent)] hover:underline",children:"显示全部"}):null]}),k.jsxs("button",{type:"button","aria-pressed":T==="directed",onClick:()=>w(W=>W==="directed"?"all":"directed"),className:Ke("w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",T==="directed"?"bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[k.jsxs("svg",{width:"26",height:"10",viewBox:"0 0 26 10",className:"shrink-0","aria-hidden":"true",children:[k.jsx("line",{x1:"1",y1:"5",x2:"19",y2:"5",stroke:Zn.directed,strokeWidth:"1.8"}),k.jsx("polygon",{points:"18,2 25,5 18,8",fill:Zn.directed})]}),k.jsx("span",{children:"A 指向 B（前置 / 因果 / 支撑）"})]}),k.jsxs("button",{type:"button","aria-pressed":T==="undirected",onClick:()=>w(W=>W==="undirected"?"all":"undirected"),className:Ke("w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",T==="undirected"?"bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[k.jsx("svg",{width:"26",height:"10",viewBox:"0 0 26 10",className:"shrink-0","aria-hidden":"true",children:k.jsx("line",{x1:"1",y1:"5",x2:"24",y2:"5",stroke:Zn.undirected,strokeWidth:"1.8"})}),k.jsx("span",{children:"A 与 B 关联 / 跨篇共现"})]})]}),k.jsxs("div",{className:"pt-2 border-t border-[var(--border-default)] space-y-1.5",children:[k.jsxs("label",{className:"relative block",children:[k.jsx(Ga,{className:"h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"}),k.jsx("input",{value:M,onChange:W=>$(W.target.value),placeholder:"搜索概念…","aria-label":"搜索星图概念",className:"w-full h-8 pl-8 pr-7 rounded-lg bg-[var(--bg-app)] border border-[var(--border-strong)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"}),M?k.jsx("button",{type:"button","aria-label":"清空搜索",onClick:()=>$(""),className:"absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",children:k.jsx(on,{className:"h-3 w-3"})}):null]}),La.length>0?k.jsx("ul",{className:"rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] divide-y divide-[var(--border-default)] max-h-40 overflow-y-auto",children:La.map(W=>k.jsx("li",{children:k.jsxs("button",{type:"button",onClick:()=>{ht(W),$("")},className:"w-full text-left px-2.5 py-1.5 text-xs text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2",children:[k.jsx("span",{className:"truncate",children:W.canonical_label}),k.jsx("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums shrink-0",children:W.mention_count??0})]})},W.id))}):null]})]}):null]}):null,R&&j==="canvas"&&Ve.length>0?k.jsx("div",{className:"absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-full max-w-md sm:max-w-xl px-3 pointer-events-none",children:k.jsxs("div",{className:"pointer-events-auto v2-glass-bar rounded-2xl px-4 py-3 space-y-2.5 shadow-lg v2-spotlight-enter",children:[ze?k.jsxs("div",{"aria-live":"polite",className:"flex items-center justify-between gap-3 border-b border-[var(--border-default)] pb-2",children:[k.jsxs("div",{className:"min-w-0 flex items-center gap-2",children:[k.jsx(sn,{className:Ke("h-3.5 w-3.5 shrink-0",D&&"v2-star-twinkle"),style:{color:Wt?.color??"var(--warm)"}}),k.jsxs("div",{className:"min-w-0 flex items-center gap-1.5",children:[k.jsx("span",{className:"text-xs font-medium text-[var(--warm)] shrink-0",children:He>=Ve.length&&!D?"星图已点亮":"刚刚点亮"}),k.jsx("span",{className:"text-xs text-[var(--ink-muted)] shrink-0","aria-hidden":"true",children:"·"}),k.jsx(rt,{label:`定位并查看「${ze.canonical_label}」`,side:"top",children:k.jsxs("button",{type:"button",onClick:()=>{G(!1),S(!1),ht(ze)},className:"reader-serif text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] truncate transition-colors",children:["「",ze.canonical_label,"」"]})}),Wt?k.jsxs("span",{className:"hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] shrink-0 max-w-32",children:[k.jsx("i",{className:"h-1.5 w-1.5 rotate-45 shrink-0",style:{backgroundColor:Wt.color}}),k.jsx("span",{className:"truncate",children:Wt.label})]}):null,ze.created_at?k.jsx("span",{className:"hidden md:inline text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0",children:qs(ze.created_at)}):null]})]}),k.jsxs("span",{className:"text-xs font-medium text-[var(--ink-secondary)] tabular-nums shrink-0",children:[He," / ",Ve.length," 颗星辰"]})]}):null,k.jsxs("div",{className:"flex items-center gap-2",children:[k.jsx("button",{type:"button","aria-label":D?"暂停回放":"继续回放",onClick:()=>{!D&&He>=Ve.length&&z(1),S(W=>!W)},className:"h-7 w-7 inline-flex items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shrink-0",children:D?k.jsx(Oa,{className:"h-3.5 w-3.5"}):k.jsx(Ua,{className:"h-3.5 w-3.5"})}),k.jsx("input",{type:"range","aria-label":"星图生长时间轴",min:1,max:Ve.length,value:He,onChange:W=>{S(!1),z(Number(W.target.value))},className:"flex-1 accent-[var(--accent)] cursor-pointer"}),k.jsx("div",{className:"inline-flex p-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[11px] tabular-nums shrink-0",children:[.5,1,2].map(W=>k.jsxs("button",{type:"button",onClick:()=>A(W),className:Ke("px-1.5 h-5 rounded-full transition-colors",L===W?"bg-[var(--bg-surface)] text-[var(--accent)] font-semibold shadow-xs":"text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"),children:[W,"x"]},W))}),k.jsx(rt,{label:F?"已开启镜头跟随点亮星辰":"开启镜头自动跟随",side:"top",children:k.jsx("button",{type:"button","aria-label":"镜头跟随","aria-pressed":F,onClick:()=>P(W=>!W),className:Ke("v2-pressable p-1.5 rounded-full transition-colors",F?"bg-[var(--accent-soft)] text-[var(--accent)]":"text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"),children:k.jsx(al,{className:"h-3.5 w-3.5"})})}),k.jsx(rt,{label:"重新播放",side:"top",children:k.jsx("button",{type:"button","aria-label":"重新播放",onClick:()=>{z(1),S(!0)},className:"v2-pressable p-1.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:k.jsx(Xs,{className:"h-3.5 w-3.5"})})}),k.jsx(rt,{label:"退出回放",side:"top",children:k.jsx("button",{type:"button","aria-label":"退出回放",onClick:()=>{G(!1),S(!1)},className:"v2-pressable p-1.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:k.jsx(on,{className:"h-3.5 w-3.5"})})})]})]})}):null,le.length>0&&j==="canvas"?k.jsxs("div",{className:"absolute bottom-4 right-4 z-10 v2-glass-bar flex items-center gap-0.5 p-1 rounded-full",children:[k.jsx(rt,{label:"缩小星图",side:"top",children:k.jsx(lt,{size:"icon",variant:"ghost","aria-label":"缩小星图",onClick:()=>f.current?.zoomOut(),className:"h-7 w-7",children:k.jsx(Ys,{className:"h-3.5 w-3.5"})})}),k.jsx(rt,{label:"放大星图",side:"top",children:k.jsx(lt,{size:"icon",variant:"ghost","aria-label":"放大星图",onClick:()=>f.current?.zoomIn(),className:"h-7 w-7",children:k.jsx(Na,{className:"h-3.5 w-3.5"})})}),k.jsx(rt,{label:"适配视野",side:"top",children:k.jsx(lt,{size:"icon",variant:"ghost","aria-label":"适配视野",onClick:()=>f.current?.fit(),className:"h-7 w-7",children:k.jsx(il,{className:"h-3.5 w-3.5"})})})]}):null]}),Se&&ke?k.jsxs("aside",{"aria-label":"概念详情","data-side":"right","data-state":"open",className:"v2-sheet-content w-80 shrink-0 border-l border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col overflow-hidden",children:[k.jsxs("div",{className:"h-11 px-4 flex items-center justify-between border-b border-[var(--border-default)] shrink-0",children:[k.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"概念详情"}),k.jsx(rt,{label:"关闭概念详情",side:"left",children:k.jsx("button",{type:"button","aria-label":"关闭概念详情",onClick:()=>ht(null),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:k.jsx(on,{className:"h-4 w-4"})})})]}),k.jsxs("div",{className:"flex-1 overflow-y-auto p-4 space-y-4",children:[k.jsxs("div",{className:"space-y-2",children:[k.jsx("h3",{className:"reader-serif text-lg font-semibold text-[var(--ink-primary)] leading-snug",children:Se.canonical_label}),k.jsxs("div",{className:"flex flex-wrap items-center gap-1.5",children:[Dn?k.jsxs(ln,{variant:"neutral",children:[k.jsx("i",{className:"h-1.5 w-1.5 rotate-45 inline-block shrink-0",style:{backgroundColor:Dn.color}}),k.jsx("span",{className:"truncate max-w-36",children:Dn.label})]}):null,k.jsx(ln,{variant:ke.badgeVariant,children:ke.badgeLabel}),k.jsxs(ln,{variant:"neutral",className:"tabular-nums",children:["连接度 ",ke.degree]})]})]}),k.jsxs("section",{"aria-label":"概念洞察与伴读入口",className:"v2-section-group p-3.5 space-y-3",children:[k.jsxs("div",{className:"grid grid-cols-3 gap-2 text-center",children:[k.jsxs("div",{className:"rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 py-1.5",children:[k.jsx("p",{className:"text-[11px] text-[var(--ink-muted)]",children:"跨资料频次"}),k.jsx("p",{className:"mt-0.5 text-xs font-semibold tabular-nums text-[var(--ink-primary)]",children:ke.sourceCount!=null?`${ke.sourceCount} 篇`:`${ke.mentionCount} 次`})]}),k.jsxs("div",{className:"rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 py-1.5",children:[k.jsx("p",{className:"text-[11px] text-[var(--ink-muted)]",children:"沉淀状态"}),k.jsx("p",{className:"mt-0.5 text-xs font-semibold text-[var(--ink-primary)] truncate",children:ke.shortLabel})]}),k.jsxs("div",{className:"rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 py-1.5",children:[k.jsx("p",{className:"text-[11px] text-[var(--ink-muted)]",children:"关联连接度"}),k.jsxs("p",{className:"mt-0.5 text-xs font-semibold tabular-nums text-[var(--ink-primary)]",children:[ke.degree," 条"]})]})]}),k.jsx("p",{className:"text-xs text-[var(--ink-muted)] leading-relaxed",children:ke.hintText}),k.jsxs("div",{className:"space-y-2",children:[k.jsxs(At,{to:`/ask?question=${encodeURIComponent(`请结合我的全部资料，系统梳理「${Se.canonical_label}」的定义、核心机制、关联概念与原文依据。`)}`,className:"v2-pressable w-full h-9 px-3.5 rounded-full inline-flex items-center justify-center gap-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors",children:[k.jsx(sn,{className:"h-3.5 w-3.5"}),k.jsx("span",{children:"伴读深挖此概念"}),k.jsx(Ks,{className:"h-3.5 w-3.5"})]}),b&&b.mentions.length>0?k.jsxs(At,{to:za({graph:b.mentions[0].graph_id,focus:b.mentions[0].node_id}),className:"v2-pressable w-full h-8 px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-medium border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:[k.jsx(hr,{className:"h-3.5 w-3.5 text-[var(--accent)]"}),k.jsx("span",{children:"在白板中定位此概念"})]}):null]})]}),j==="canvas"?k.jsxs("div",{className:"flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1.5",children:[k.jsx("span",{className:"pl-2 text-xs text-[var(--ink-secondary)]",children:"星团聚焦范围"}),k.jsx(Ba,{value:String(E),onValueChange:W=>C(Number(W)),ariaLabel:"星团聚焦范围",items:[{value:"1",label:"1 跳邻域"},{value:"2",label:"2 跳邻域"}]})]}):null,Se.summary||Se.description?k.jsx("p",{className:"text-sm text-[var(--ink-secondary)] leading-relaxed",children:Se.summary||Se.description}):null,m?k.jsxs("div",{className:"py-4 flex items-center gap-2 text-xs text-[var(--ink-muted)]",children:[k.jsx(fr,{className:"h-3.5 w-3.5 animate-spin"}),"加载出处与关联…"]}):b?k.jsxs(k.Fragment,{children:[b.mentions.length>0?k.jsxs("div",{className:"space-y-2",children:[k.jsxs("p",{className:"text-xs font-medium text-[var(--ink-muted)] tabular-nums",children:["来源出处（",b.mentions.length,"）"]}),k.jsx("ul",{className:"space-y-1.5",children:b.mentions.map(W=>k.jsx("li",{children:k.jsxs(At,{to:za({graph:W.graph_id,focus:W.node_id}),className:"v2-paper-card block p-2.5 rounded-xl hover:bg-[var(--bg-subtle)] transition-colors",children:[k.jsxs("div",{className:"flex items-center justify-between gap-2 text-xs font-medium text-[var(--ink-primary)]",children:[k.jsx("span",{className:"truncate",children:W.graph_title}),k.jsx(ol,{className:"h-3 w-3 text-[var(--ink-muted)] shrink-0"})]}),W.note?k.jsx("p",{className:"mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2",children:W.note}):null]})},`${W.graph_id}-${W.node_id}`))})]}):null,b.links.length>0?k.jsxs("div",{className:"space-y-2",children:[k.jsxs("p",{className:"text-xs font-medium text-[var(--ink-muted)] tabular-nums",children:["相连概念（",b.links.length,"）"]}),k.jsx("div",{className:"space-y-1.5",children:b.links.slice(0,12).map(W=>{const Q=W.from_concept===Se.id?W.to_concept:W.from_concept,be=le.find(Pe=>Pe.id===Q);return be?k.jsxs("button",{type:"button",onClick:()=>ht(be),className:"v2-paper-card v2-pressable w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] text-xs flex items-center justify-between gap-2",children:[k.jsx("span",{className:"truncate font-medium text-[var(--ink-primary)]",children:be.canonical_label}),k.jsx(ln,{variant:"brand",children:ho(W.relation_type)})]},W.id):null})})]}):null]}):null]})]}):null]})]})})}export{Eg as default};
