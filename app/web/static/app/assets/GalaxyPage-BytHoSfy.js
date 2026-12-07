import{c as Mr,aO as Wr,r as ie,aR as Rt,aM as Wi,j as k,E as os,a3 as ss,u as $n,aS as ls,D as us,B as tt,X as Ot,L as Vn,az as la,H as ua,g as qn,as as ds,P as da,w as Ut,t as ca,d as Ke,S as Xn,R as cs,aT as hs,al as fs,J as gs,aU as vs,A as ps,aq as ha,e as fa}from"./index-CrcHkTEg.js";import{B as jt}from"./Badge-DmxagULz.js";import{G as ms}from"./EmptyIllustrations-mp4vPvWy.js";import{P as bs,a as ys,b as xs}from"./Popover-sEsYM-4H.js";import{C as ga}from"./Select-DdsWz3-g.js";import{A as va}from"./Tabs-BK3cRiCW.js";import{T as _s,S as Ze}from"./Tooltip-BxymuQVa.js";import{m as dn}from"./motion-BoE6RMsy.js";import{L as Ts}from"./list-BVi1mpDp.js";import{M as Ss}from"./maximize-2-4tOVgmsn.js";import{E as Es}from"./external-link-CNOoosXR.js";import"./index-CRfYgTKV.js";import"./index-BSNFl5Ae.js";import"./index-DTye_bn2.js";import"./index-B0SDneNz.js";import"./index-AgAnPYia.js";import"./check-XBZXCGzR.js";const Bi={name:"pause",size:24,node:[["rect",{x:"14",y:"3",width:"5",height:"18",rx:"1",key:"kaeet6"}],["rect",{x:"5",y:"3",width:"5",height:"18",rx:"1",key:"1wsw3u"}]]};Bi.node;const pa=Mr(Bi);const Oi={name:"play",size:24,node:[["path",{d:"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",key:"10ikf1"}]]};Oi.node;const ma=Mr(Oi);const Ui={name:"route",size:24,node:[["path",{d:"M9 5h8.5a1 1 0 010 7h-11a1 1 0 000 7H15",key:"1r1aam"}],["circle",{cx:"18",cy:"19",r:"3",key:"1xt0gg"}],["circle",{cx:"6",cy:"5",r:"3",key:"151irh"}]]};Ui.node;const ws=Mr(Ui);var cn={exports:{}},ba;function As(){if(ba)return cn.exports;ba=1;var r=typeof Reflect=="object"?Reflect:null,n=r&&typeof r.apply=="function"?r.apply:function(x,T,w){return Function.prototype.apply.call(x,T,w)},t;r&&typeof r.ownKeys=="function"?t=r.ownKeys:Object.getOwnPropertySymbols?t=function(x){return Object.getOwnPropertyNames(x).concat(Object.getOwnPropertySymbols(x))}:t=function(x){return Object.getOwnPropertyNames(x)};function e(p){console&&console.warn&&console.warn(p)}var a=Number.isNaN||function(x){return x!==x};function i(){i.init.call(this)}cn.exports=i,cn.exports.once=f,i.EventEmitter=i,i.prototype._events=void 0,i.prototype._eventsCount=0,i.prototype._maxListeners=void 0;var s=10;function o(p){if(typeof p!="function")throw new TypeError('The "listener" argument must be of type Function. Received type '+typeof p)}Object.defineProperty(i,"defaultMaxListeners",{enumerable:!0,get:function(){return s},set:function(p){if(typeof p!="number"||p<0||a(p))throw new RangeError('The value of "defaultMaxListeners" is out of range. It must be a non-negative number. Received '+p+".");s=p}}),i.init=function(){(this._events===void 0||this._events===Object.getPrototypeOf(this)._events)&&(this._events=Object.create(null),this._eventsCount=0),this._maxListeners=this._maxListeners||void 0},i.prototype.setMaxListeners=function(x){if(typeof x!="number"||x<0||a(x))throw new RangeError('The value of "n" is out of range. It must be a non-negative number. Received '+x+".");return this._maxListeners=x,this};function l(p){return p._maxListeners===void 0?i.defaultMaxListeners:p._maxListeners}i.prototype.getMaxListeners=function(){return l(this)},i.prototype.emit=function(x){for(var T=[],w=1;w<arguments.length;w++)T.push(arguments[w]);var A=x==="error",C=this._events;if(C!==void 0)A=A&&C.error===void 0;else if(!A)return!1;if(A){var R;if(T.length>0&&(R=T[0]),R instanceof Error)throw R;var G=new Error("Unhandled error."+(R?" ("+R.message+")":""));throw G.context=R,G}var D=C[x];if(D===void 0)return!1;if(typeof D=="function")n(D,this,T);else for(var S=D.length,z=v(D,S),w=0;w<S;++w)n(z[w],this,T);return!0};function u(p,x,T,w){var A,C,R;if(o(T),C=p._events,C===void 0?(C=p._events=Object.create(null),p._eventsCount=0):(C.newListener!==void 0&&(p.emit("newListener",x,T.listener?T.listener:T),C=p._events),R=C[x]),R===void 0)R=C[x]=T,++p._eventsCount;else if(typeof R=="function"?R=C[x]=w?[T,R]:[R,T]:w?R.unshift(T):R.push(T),A=l(p),A>0&&R.length>A&&!R.warned){R.warned=!0;var G=new Error("Possible EventEmitter memory leak detected. "+R.length+" "+String(x)+" listeners added. Use emitter.setMaxListeners() to increase limit");G.name="MaxListenersExceededWarning",G.emitter=p,G.type=x,G.count=R.length,e(G)}return p}i.prototype.addListener=function(x,T){return u(this,x,T,!1)},i.prototype.on=i.prototype.addListener,i.prototype.prependListener=function(x,T){return u(this,x,T,!0)};function d(){if(!this.fired)return this.target.removeListener(this.type,this.wrapFn),this.fired=!0,arguments.length===0?this.listener.call(this.target):this.listener.apply(this.target,arguments)}function c(p,x,T){var w={fired:!1,wrapFn:void 0,target:p,type:x,listener:T},A=d.bind(w);return A.listener=T,w.wrapFn=A,A}i.prototype.once=function(x,T){return o(T),this.on(x,c(this,x,T)),this},i.prototype.prependOnceListener=function(x,T){return o(T),this.prependListener(x,c(this,x,T)),this},i.prototype.removeListener=function(x,T){var w,A,C,R,G;if(o(T),A=this._events,A===void 0)return this;if(w=A[x],w===void 0)return this;if(w===T||w.listener===T)--this._eventsCount===0?this._events=Object.create(null):(delete A[x],A.removeListener&&this.emit("removeListener",x,w.listener||T));else if(typeof w!="function"){for(C=-1,R=w.length-1;R>=0;R--)if(w[R]===T||w[R].listener===T){G=w[R].listener,C=R;break}if(C<0)return this;C===0?w.shift():_(w,C),w.length===1&&(A[x]=w[0]),A.removeListener!==void 0&&this.emit("removeListener",x,G||T)}return this},i.prototype.off=i.prototype.removeListener,i.prototype.removeAllListeners=function(x){var T,w,A;if(w=this._events,w===void 0)return this;if(w.removeListener===void 0)return arguments.length===0?(this._events=Object.create(null),this._eventsCount=0):w[x]!==void 0&&(--this._eventsCount===0?this._events=Object.create(null):delete w[x]),this;if(arguments.length===0){var C=Object.keys(w),R;for(A=0;A<C.length;++A)R=C[A],R!=="removeListener"&&this.removeAllListeners(R);return this.removeAllListeners("removeListener"),this._events=Object.create(null),this._eventsCount=0,this}if(T=w[x],typeof T=="function")this.removeListener(x,T);else if(T!==void 0)for(A=T.length-1;A>=0;A--)this.removeListener(x,T[A]);return this};function h(p,x,T){var w=p._events;if(w===void 0)return[];var A=w[x];return A===void 0?[]:typeof A=="function"?T?[A.listener||A]:[A]:T?m(A):v(A,A.length)}i.prototype.listeners=function(x){return h(this,x,!0)},i.prototype.rawListeners=function(x){return h(this,x,!1)},i.listenerCount=function(p,x){return typeof p.listenerCount=="function"?p.listenerCount(x):g.call(p,x)},i.prototype.listenerCount=g;function g(p){var x=this._events;if(x!==void 0){var T=x[p];if(typeof T=="function")return 1;if(T!==void 0)return T.length}return 0}i.prototype.eventNames=function(){return this._eventsCount>0?t(this._events):[]};function v(p,x){for(var T=new Array(x),w=0;w<x;++w)T[w]=p[w];return T}function _(p,x){for(;x+1<p.length;x++)p[x]=p[x+1];p.pop()}function m(p){for(var x=new Array(p.length),T=0;T<x.length;++T)x[T]=p[T].listener||p[T];return x}function f(p,x){return new Promise(function(T,w){function A(R){p.removeListener(x,C),w(R)}function C(){typeof p.removeListener=="function"&&p.removeListener("error",A),T([].slice.call(arguments))}y(p,x,C,{once:!0}),x!=="error"&&b(p,A,{once:!0})})}function b(p,x,T){typeof p.on=="function"&&y(p,"error",x,T)}function y(p,x,T,w){if(typeof p.on=="function")w.once?p.once(x,T):p.on(x,T);else if(typeof p.addEventListener=="function")p.addEventListener(x,function A(C){w.once&&p.removeEventListener(x,A),T(C)});else throw new TypeError('The "emitter" argument must be of type EventEmitter. Received type '+typeof p)}return cn.exports}var Br=As();function Rs(){const r=arguments[0];for(let n=1,t=arguments.length;n<t;n++)if(arguments[n])for(const e in arguments[n])r[e]=arguments[n][e];return r}let Pe=Rs;typeof Object.assign=="function"&&(Pe=Object.assign);function He(r,n,t,e){const a=r._nodes.get(n);let i=null;return a&&(e==="mixed"?i=a.out&&a.out[t]||a.undirected&&a.undirected[t]:e==="directed"?i=a.out&&a.out[t]:i=a.undirected&&a.undirected[t]),i}function ze(r){return typeof r=="object"&&r!==null}function ji(r){let n;for(n in r)return!1;return!0}function Ue(r,n,t){Object.defineProperty(r,n,{enumerable:!1,configurable:!1,writable:!0,value:t})}function Ve(r,n,t){const e={enumerable:!0,configurable:!0};typeof t=="function"?e.get=t:(e.value=t,e.writable=!1),Object.defineProperty(r,n,e)}function ya(r){return!(!ze(r)||r.attributes&&!Array.isArray(r.attributes))}function Ds(){let r=Math.floor(Math.random()*256)&255;return()=>r++}function rt(){const r=arguments;let n=null,t=-1;return{[Symbol.iterator](){return this},next(){let e=null;do{if(n===null){if(t++,t>=r.length)return{done:!0};n=r[t][Symbol.iterator]()}if(e=n.next(),e.done){n=null;continue}break}while(!0);return e}}}function Ft(){return{[Symbol.iterator](){return this},next(){return{done:!0}}}}class Or extends Error{constructor(n){super(),this.name="GraphError",this.message=n}}class Q extends Or{constructor(n){super(n),this.name="InvalidArgumentsGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,Q.prototype.constructor)}}class Y extends Or{constructor(n){super(n),this.name="NotFoundGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,Y.prototype.constructor)}}class ae extends Or{constructor(n){super(n),this.name="UsageGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,ae.prototype.constructor)}}function Hi(r,n){this.key=r,this.attributes=n,this.clear()}Hi.prototype.clear=function(){this.inDegree=0,this.outDegree=0,this.undirectedDegree=0,this.undirectedLoops=0,this.directedLoops=0,this.in={},this.out={},this.undirected={}};function $i(r,n){this.key=r,this.attributes=n,this.clear()}$i.prototype.clear=function(){this.inDegree=0,this.outDegree=0,this.directedLoops=0,this.in={},this.out={}};function Vi(r,n){this.key=r,this.attributes=n,this.clear()}Vi.prototype.clear=function(){this.undirectedDegree=0,this.undirectedLoops=0,this.undirected={}};function Nt(r,n,t,e,a){this.key=n,this.attributes=a,this.undirected=r,this.source=t,this.target=e}Nt.prototype.attach=function(){let r="out",n="in";this.undirected&&(r=n="undirected");const t=this.source.key,e=this.target.key;this.source[r][e]=this,!(this.undirected&&t===e)&&(this.target[n][t]=this)};Nt.prototype.attachMulti=function(){let r="out",n="in";const t=this.source.key,e=this.target.key;this.undirected&&(r=n="undirected");const a=this.source[r],i=a[e];if(typeof i>"u"){a[e]=this,this.undirected&&t===e||(this.target[n][t]=this);return}i.previous=this,this.next=i,a[e]=this,this.target[n][t]=this};Nt.prototype.detach=function(){const r=this.source.key,n=this.target.key;let t="out",e="in";this.undirected&&(t=e="undirected"),delete this.source[t][n],delete this.target[e][r]};Nt.prototype.detachMulti=function(){const r=this.source.key,n=this.target.key;let t="out",e="in";this.undirected&&(t=e="undirected"),this.previous===void 0?this.next===void 0?(delete this.source[t][n],delete this.target[e][r]):(this.next.previous=void 0,this.source[t][n]=this.next,this.target[e][r]=this.next):(this.previous.next=this.next,this.next!==void 0&&(this.next.previous=this.previous))};const qi=0,Xi=1,Cs=2,Yi=3;function at(r,n,t,e,a,i,s){let o,l,u,d;if(e=""+e,t===qi){if(o=r._nodes.get(e),!o)throw new Y(`Graph.${n}: could not find the "${e}" node in the graph.`);u=a,d=i}else if(t===Yi){if(a=""+a,l=r._edges.get(a),!l)throw new Y(`Graph.${n}: could not find the "${a}" edge in the graph.`);const c=l.source.key,h=l.target.key;if(e===c)o=l.target;else if(e===h)o=l.source;else throw new Y(`Graph.${n}: the "${e}" node is not attached to the "${a}" edge (${c}, ${h}).`);u=i,d=s}else{if(l=r._edges.get(e),!l)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`);t===Xi?o=l.source:o=l.target,u=a,d=i}return[o,u,d]}function ks(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=at(this,n,t,e,a,i);return s.attributes[o]}}function Ls(r,n,t){r.prototype[n]=function(e,a){const[i]=at(this,n,t,e,a);return i.attributes}}function Ps(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=at(this,n,t,e,a,i);return s.attributes.hasOwnProperty(o)}}function Is(r,n,t){r.prototype[n]=function(e,a,i,s){const[o,l,u]=at(this,n,t,e,a,i,s);return o.attributes[l]=u,this.emit("nodeAttributesUpdated",{key:o.key,type:"set",attributes:o.attributes,name:l}),this}}function Fs(r,n,t){r.prototype[n]=function(e,a,i,s){const[o,l,u]=at(this,n,t,e,a,i,s);if(typeof u!="function")throw new Q(`Graph.${n}: updater should be a function.`);const d=o.attributes,c=u(d[l]);return d[l]=c,this.emit("nodeAttributesUpdated",{key:o.key,type:"set",attributes:o.attributes,name:l}),this}}function Ns(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=at(this,n,t,e,a,i);return delete s.attributes[o],this.emit("nodeAttributesUpdated",{key:s.key,type:"remove",attributes:s.attributes,name:o}),this}}function Gs(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=at(this,n,t,e,a,i);if(!ze(o))throw new Q(`Graph.${n}: provided attributes are not a plain object.`);return s.attributes=o,this.emit("nodeAttributesUpdated",{key:s.key,type:"replace",attributes:s.attributes}),this}}function zs(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=at(this,n,t,e,a,i);if(!ze(o))throw new Q(`Graph.${n}: provided attributes are not a plain object.`);return Pe(s.attributes,o),this.emit("nodeAttributesUpdated",{key:s.key,type:"merge",attributes:s.attributes,data:o}),this}}function Ms(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=at(this,n,t,e,a,i);if(typeof o!="function")throw new Q(`Graph.${n}: provided updater is not a function.`);return s.attributes=o(s.attributes),this.emit("nodeAttributesUpdated",{key:s.key,type:"update",attributes:s.attributes}),this}}const Ws=[{name:r=>`get${r}Attribute`,attacher:ks},{name:r=>`get${r}Attributes`,attacher:Ls},{name:r=>`has${r}Attribute`,attacher:Ps},{name:r=>`set${r}Attribute`,attacher:Is},{name:r=>`update${r}Attribute`,attacher:Fs},{name:r=>`remove${r}Attribute`,attacher:Ns},{name:r=>`replace${r}Attributes`,attacher:Gs},{name:r=>`merge${r}Attributes`,attacher:zs},{name:r=>`update${r}Attributes`,attacher:Ms}];function Bs(r){Ws.forEach(function({name:n,attacher:t}){t(r,n("Node"),qi),t(r,n("Source"),Xi),t(r,n("Target"),Cs),t(r,n("Opposite"),Yi)})}function Os(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ae(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ae(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=He(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ae(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return i.attributes[a]}}function Us(r,n,t){r.prototype[n]=function(e){let a;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ae(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>1){if(this.multi)throw new ae(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const i=""+e,s=""+arguments[1];if(a=He(this,i,s,t),!a)throw new Y(`Graph.${n}: could not find an edge for the given path ("${i}" - "${s}").`)}else{if(t!=="mixed")throw new ae(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,a=this._edges.get(e),!a)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return a.attributes}}function js(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ae(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ae(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=He(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ae(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return i.attributes.hasOwnProperty(a)}}function Hs(r,n,t){r.prototype[n]=function(e,a,i){let s;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ae(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>3){if(this.multi)throw new ae(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const o=""+e,l=""+a;if(a=arguments[2],i=arguments[3],s=He(this,o,l,t),!s)throw new Y(`Graph.${n}: could not find an edge for the given path ("${o}" - "${l}").`)}else{if(t!=="mixed")throw new ae(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,s=this._edges.get(e),!s)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return s.attributes[a]=i,this.emit("edgeAttributesUpdated",{key:s.key,type:"set",attributes:s.attributes,name:a}),this}}function $s(r,n,t){r.prototype[n]=function(e,a,i){let s;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ae(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>3){if(this.multi)throw new ae(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const o=""+e,l=""+a;if(a=arguments[2],i=arguments[3],s=He(this,o,l,t),!s)throw new Y(`Graph.${n}: could not find an edge for the given path ("${o}" - "${l}").`)}else{if(t!=="mixed")throw new ae(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,s=this._edges.get(e),!s)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(typeof i!="function")throw new Q(`Graph.${n}: updater should be a function.`);return s.attributes[a]=i(s.attributes[a]),this.emit("edgeAttributesUpdated",{key:s.key,type:"set",attributes:s.attributes,name:a}),this}}function Vs(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ae(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ae(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=He(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ae(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return delete i.attributes[a],this.emit("edgeAttributesUpdated",{key:i.key,type:"remove",attributes:i.attributes,name:a}),this}}function qs(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ae(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ae(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=He(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ae(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(!ze(a))throw new Q(`Graph.${n}: provided attributes are not a plain object.`);return i.attributes=a,this.emit("edgeAttributesUpdated",{key:i.key,type:"replace",attributes:i.attributes}),this}}function Xs(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ae(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ae(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=He(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ae(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(!ze(a))throw new Q(`Graph.${n}: provided attributes are not a plain object.`);return Pe(i.attributes,a),this.emit("edgeAttributesUpdated",{key:i.key,type:"merge",attributes:i.attributes,data:a}),this}}function Ys(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ae(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ae(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=He(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ae(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(typeof a!="function")throw new Q(`Graph.${n}: provided updater is not a function.`);return i.attributes=a(i.attributes),this.emit("edgeAttributesUpdated",{key:i.key,type:"update",attributes:i.attributes}),this}}const Ks=[{name:r=>`get${r}Attribute`,attacher:Os},{name:r=>`get${r}Attributes`,attacher:Us},{name:r=>`has${r}Attribute`,attacher:js},{name:r=>`set${r}Attribute`,attacher:Hs},{name:r=>`update${r}Attribute`,attacher:$s},{name:r=>`remove${r}Attribute`,attacher:Vs},{name:r=>`replace${r}Attributes`,attacher:qs},{name:r=>`merge${r}Attributes`,attacher:Xs},{name:r=>`update${r}Attributes`,attacher:Ys}];function Zs(r){Ks.forEach(function({name:n,attacher:t}){t(r,n("Edge"),"mixed"),t(r,n("DirectedEdge"),"directed"),t(r,n("UndirectedEdge"),"undirected")})}const Qs=[{name:"edges",type:"mixed"},{name:"inEdges",type:"directed",direction:"in"},{name:"outEdges",type:"directed",direction:"out"},{name:"inboundEdges",type:"mixed",direction:"in"},{name:"outboundEdges",type:"mixed",direction:"out"},{name:"directedEdges",type:"directed"},{name:"undirectedEdges",type:"undirected"}];function Js(r,n,t,e){let a=!1;for(const i in n){if(i===e)continue;const s=n[i];if(a=t(s.key,s.attributes,s.source.key,s.target.key,s.source.attributes,s.target.attributes,s.undirected),r&&a)return s.key}}function el(r,n,t,e){let a,i,s,o=!1;for(const l in n)if(l!==e){a=n[l];do{if(i=a.source,s=a.target,o=t(a.key,a.attributes,i.key,s.key,i.attributes,s.attributes,a.undirected),r&&o)return a.key;a=a.next}while(a!==void 0)}}function Yn(r,n){const t=Object.keys(r),e=t.length;let a,i=0;return{[Symbol.iterator](){return this},next(){do if(a)a=a.next;else{if(i>=e)return{done:!0};const s=t[i++];if(s===n){a=void 0;continue}a=r[s]}while(!a);return{done:!1,value:{edge:a.key,attributes:a.attributes,source:a.source.key,target:a.target.key,sourceAttributes:a.source.attributes,targetAttributes:a.target.attributes,undirected:a.undirected}}}}}function tl(r,n,t,e){const a=n[t];if(!a)return;const i=a.source,s=a.target;if(e(a.key,a.attributes,i.key,s.key,i.attributes,s.attributes,a.undirected)&&r)return a.key}function nl(r,n,t,e){let a=n[t];if(!a)return;let i=!1;do{if(i=e(a.key,a.attributes,a.source.key,a.target.key,a.source.attributes,a.target.attributes,a.undirected),r&&i)return a.key;a=a.next}while(a!==void 0)}function Kn(r,n){let t=r[n];if(t.next!==void 0)return{[Symbol.iterator](){return this},next(){if(!t)return{done:!0};const a={edge:t.key,attributes:t.attributes,source:t.source.key,target:t.target.key,sourceAttributes:t.source.attributes,targetAttributes:t.target.attributes,undirected:t.undirected};return t=t.next,{done:!1,value:a}}};let e=!1;return{[Symbol.iterator](){return this},next(){return e===!0?{done:!0}:(e=!0,{done:!1,value:{edge:t.key,attributes:t.attributes,source:t.source.key,target:t.target.key,sourceAttributes:t.source.attributes,targetAttributes:t.target.attributes,undirected:t.undirected}})}}}function rl(r,n){if(r.size===0)return[];if(n==="mixed"||n===r.type)return Array.from(r._edges.keys());const t=n==="undirected"?r.undirectedSize:r.directedSize,e=new Array(t),a=n==="undirected",i=r._edges.values();let s=0,o,l;for(;o=i.next(),o.done!==!0;)l=o.value,l.undirected===a&&(e[s++]=l.key);return e}function Ki(r,n,t,e){if(n.size===0)return;const a=t!=="mixed"&&t!==n.type,i=t==="undirected";let s,o,l=!1;const u=n._edges.values();for(;s=u.next(),s.done!==!0;){if(o=s.value,a&&o.undirected!==i)continue;const{key:d,attributes:c,source:h,target:g}=o;if(l=e(d,c,h.key,g.key,h.attributes,g.attributes,o.undirected),r&&l)return d}}function al(r,n){if(r.size===0)return Ft();const t=n!=="mixed"&&n!==r.type,e=n==="undirected",a=r._edges.values();return{[Symbol.iterator](){return this},next(){let i,s;for(;;){if(i=a.next(),i.done)return i;if(s=i.value,!(t&&s.undirected!==e))break}return{value:{edge:s.key,attributes:s.attributes,source:s.source.key,target:s.target.key,sourceAttributes:s.source.attributes,targetAttributes:s.target.attributes,undirected:s.undirected},done:!1}}}}function Ur(r,n,t,e,a,i){const s=n?el:Js;let o;if(t!=="undirected"&&(e!=="out"&&(o=s(r,a.in,i),r&&o)||e!=="in"&&(o=s(r,a.out,i,e?void 0:a.key),r&&o))||t!=="directed"&&(o=s(r,a.undirected,i),r&&o))return o}function il(r,n,t,e){const a=[];return Ur(!1,r,n,t,e,function(i){a.push(i)}),a}function ol(r,n,t){let e=Ft();return r!=="undirected"&&(n!=="out"&&typeof t.in<"u"&&(e=rt(e,Yn(t.in))),n!=="in"&&typeof t.out<"u"&&(e=rt(e,Yn(t.out,n?void 0:t.key)))),r!=="directed"&&typeof t.undirected<"u"&&(e=rt(e,Yn(t.undirected))),e}function jr(r,n,t,e,a,i,s){const o=t?nl:tl;let l;if(n!=="undirected"&&(typeof a.in<"u"&&e!=="out"&&(l=o(r,a.in,i,s),r&&l)||typeof a.out<"u"&&e!=="in"&&(e||a.key!==i)&&(l=o(r,a.out,i,s),r&&l))||n!=="directed"&&typeof a.undirected<"u"&&(l=o(r,a.undirected,i,s),r&&l))return l}function sl(r,n,t,e,a){const i=[];return jr(!1,r,n,t,e,a,function(s){i.push(s)}),i}function ll(r,n,t,e){let a=Ft();return r!=="undirected"&&(typeof t.in<"u"&&n!=="out"&&e in t.in&&(a=rt(a,Kn(t.in,e))),typeof t.out<"u"&&n!=="in"&&e in t.out&&(n||t.key!==e)&&(a=rt(a,Kn(t.out,e)))),r!=="directed"&&typeof t.undirected<"u"&&e in t.undirected&&(a=rt(a,Kn(t.undirected,e))),a}function ul(r,n){const{name:t,type:e,direction:a}=n;r.prototype[t]=function(i,s){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return[];if(!arguments.length)return rl(this,e);if(arguments.length===1){i=""+i;const o=this._nodes.get(i);if(typeof o>"u")throw new Y(`Graph.${t}: could not find the "${i}" node in the graph.`);return il(this.multi,e==="mixed"?this.type:e,a,o)}if(arguments.length===2){i=""+i,s=""+s;const o=this._nodes.get(i);if(!o)throw new Y(`Graph.${t}:  could not find the "${i}" source node in the graph.`);if(!this._nodes.has(s))throw new Y(`Graph.${t}:  could not find the "${s}" target node in the graph.`);return sl(e,this.multi,a,o,s)}throw new Q(`Graph.${t}: too many arguments (expecting 0, 1 or 2 and got ${arguments.length}).`)}}function dl(r,n){const{name:t,type:e,direction:a}=n,i="forEach"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(u,d,c){if(!(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)){if(arguments.length===1)return c=u,Ki(!1,this,e,c);if(arguments.length===2){u=""+u,c=d;const h=this._nodes.get(u);if(typeof h>"u")throw new Y(`Graph.${i}: could not find the "${u}" node in the graph.`);return Ur(!1,this.multi,e==="mixed"?this.type:e,a,h,c)}if(arguments.length===3){u=""+u,d=""+d;const h=this._nodes.get(u);if(!h)throw new Y(`Graph.${i}:  could not find the "${u}" source node in the graph.`);if(!this._nodes.has(d))throw new Y(`Graph.${i}:  could not find the "${d}" target node in the graph.`);return jr(!1,e,this.multi,a,h,d,c)}throw new Q(`Graph.${i}: too many arguments (expecting 1, 2 or 3 and got ${arguments.length}).`)}};const s="map"+t[0].toUpperCase()+t.slice(1);r.prototype[s]=function(){const u=Array.prototype.slice.call(arguments),d=u.pop();let c;if(u.length===0){let h=0;e!=="directed"&&(h+=this.undirectedSize),e!=="undirected"&&(h+=this.directedSize),c=new Array(h);let g=0;u.push((v,_,m,f,b,y,p)=>{c[g++]=d(v,_,m,f,b,y,p)})}else c=[],u.push((h,g,v,_,m,f,b)=>{c.push(d(h,g,v,_,m,f,b))});return this[i].apply(this,u),c};const o="filter"+t[0].toUpperCase()+t.slice(1);r.prototype[o]=function(){const u=Array.prototype.slice.call(arguments),d=u.pop(),c=[];return u.push((h,g,v,_,m,f,b)=>{d(h,g,v,_,m,f,b)&&c.push(h)}),this[i].apply(this,u),c};const l="reduce"+t[0].toUpperCase()+t.slice(1);r.prototype[l]=function(){let u=Array.prototype.slice.call(arguments);if(u.length<2||u.length>4)throw new Q(`Graph.${l}: invalid number of arguments (expecting 2, 3 or 4 and got ${u.length}).`);if(typeof u[u.length-1]=="function"&&typeof u[u.length-2]!="function")throw new Q(`Graph.${l}: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.`);let d,c;u.length===2?(d=u[0],c=u[1],u=[]):u.length===3?(d=u[1],c=u[2],u=[u[0]]):u.length===4&&(d=u[2],c=u[3],u=[u[0],u[1]]);let h=c;return u.push((g,v,_,m,f,b,y)=>{h=d(h,g,v,_,m,f,b,y)}),this[i].apply(this,u),h}}function cl(r,n){const{name:t,type:e,direction:a}=n,i="find"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(l,u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return!1;if(arguments.length===1)return d=l,Ki(!0,this,e,d);if(arguments.length===2){l=""+l,d=u;const c=this._nodes.get(l);if(typeof c>"u")throw new Y(`Graph.${i}: could not find the "${l}" node in the graph.`);return Ur(!0,this.multi,e==="mixed"?this.type:e,a,c,d)}if(arguments.length===3){l=""+l,u=""+u;const c=this._nodes.get(l);if(!c)throw new Y(`Graph.${i}:  could not find the "${l}" source node in the graph.`);if(!this._nodes.has(u))throw new Y(`Graph.${i}:  could not find the "${u}" target node in the graph.`);return jr(!0,e,this.multi,a,c,u,d)}throw new Q(`Graph.${i}: too many arguments (expecting 1, 2 or 3 and got ${arguments.length}).`)};const s="some"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[s]=function(){const l=Array.prototype.slice.call(arguments),u=l.pop();return l.push((c,h,g,v,_,m,f)=>u(c,h,g,v,_,m,f)),!!this[i].apply(this,l)};const o="every"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[o]=function(){const l=Array.prototype.slice.call(arguments),u=l.pop();return l.push((c,h,g,v,_,m,f)=>!u(c,h,g,v,_,m,f)),!this[i].apply(this,l)}}function hl(r,n){const{name:t,type:e,direction:a}=n,i=t.slice(0,-1)+"Entries";r.prototype[i]=function(s,o){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return Ft();if(!arguments.length)return al(this,e);if(arguments.length===1){s=""+s;const l=this._nodes.get(s);if(!l)throw new Y(`Graph.${i}: could not find the "${s}" node in the graph.`);return ol(e,a,l)}if(arguments.length===2){s=""+s,o=""+o;const l=this._nodes.get(s);if(!l)throw new Y(`Graph.${i}:  could not find the "${s}" source node in the graph.`);if(!this._nodes.has(o))throw new Y(`Graph.${i}:  could not find the "${o}" target node in the graph.`);return ll(e,a,l,o)}throw new Q(`Graph.${i}: too many arguments (expecting 0, 1 or 2 and got ${arguments.length}).`)}}function fl(r){Qs.forEach(n=>{ul(r,n),dl(r,n),cl(r,n),hl(r,n)})}const gl=[{name:"neighbors",type:"mixed"},{name:"inNeighbors",type:"directed",direction:"in"},{name:"outNeighbors",type:"directed",direction:"out"},{name:"inboundNeighbors",type:"mixed",direction:"in"},{name:"outboundNeighbors",type:"mixed",direction:"out"},{name:"directedNeighbors",type:"directed"},{name:"undirectedNeighbors",type:"undirected"}];function Gn(){this.A=null,this.B=null}Gn.prototype.wrap=function(r){this.A===null?this.A=r:this.B===null&&(this.B=r)};Gn.prototype.has=function(r){return this.A!==null&&r in this.A||this.B!==null&&r in this.B};function Ht(r,n,t,e,a){for(const i in e){const s=e[i],o=s.source,l=s.target,u=o===t?l:o;if(n&&n.has(u.key))continue;const d=a(u.key,u.attributes);if(r&&d)return u.key}}function Hr(r,n,t,e,a){if(n!=="mixed"){if(n==="undirected")return Ht(r,null,e,e.undirected,a);if(typeof t=="string")return Ht(r,null,e,e[t],a)}const i=new Gn;let s;if(n!=="undirected"){if(t!=="out"){if(s=Ht(r,null,e,e.in,a),r&&s)return s;i.wrap(e.in)}if(t!=="in"){if(s=Ht(r,i,e,e.out,a),r&&s)return s;i.wrap(e.out)}}if(n!=="directed"&&(s=Ht(r,i,e,e.undirected,a),r&&s))return s}function vl(r,n,t){if(r!=="mixed"){if(r==="undirected")return Object.keys(t.undirected);if(typeof n=="string")return Object.keys(t[n])}const e=[];return Hr(!1,r,n,t,function(a){e.push(a)}),e}function $t(r,n,t){const e=Object.keys(t),a=e.length;let i=0;return{[Symbol.iterator](){return this},next(){let s=null;do{if(i>=a)return r&&r.wrap(t),{done:!0};const o=t[e[i++]],l=o.source,u=o.target;if(s=l===n?u:l,r&&r.has(s.key)){s=null;continue}}while(s===null);return{done:!1,value:{neighbor:s.key,attributes:s.attributes}}}}}function pl(r,n,t){if(r!=="mixed"){if(r==="undirected")return $t(null,t,t.undirected);if(typeof n=="string")return $t(null,t,t[n])}let e=Ft();const a=new Gn;return r!=="undirected"&&(n!=="out"&&(e=rt(e,$t(a,t,t.in))),n!=="in"&&(e=rt(e,$t(a,t,t.out)))),r!=="directed"&&(e=rt(e,$t(a,t,t.undirected))),e}function ml(r,n){const{name:t,type:e,direction:a}=n;r.prototype[t]=function(i){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return[];i=""+i;const s=this._nodes.get(i);if(typeof s>"u")throw new Y(`Graph.${t}: could not find the "${i}" node in the graph.`);return vl(e==="mixed"?this.type:e,a,s)}}function bl(r,n){const{name:t,type:e,direction:a}=n,i="forEach"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return;u=""+u;const c=this._nodes.get(u);if(typeof c>"u")throw new Y(`Graph.${i}: could not find the "${u}" node in the graph.`);Hr(!1,e==="mixed"?this.type:e,a,c,d)};const s="map"+t[0].toUpperCase()+t.slice(1);r.prototype[s]=function(u,d){const c=[];return this[i](u,(h,g)=>{c.push(d(h,g))}),c};const o="filter"+t[0].toUpperCase()+t.slice(1);r.prototype[o]=function(u,d){const c=[];return this[i](u,(h,g)=>{d(h,g)&&c.push(h)}),c};const l="reduce"+t[0].toUpperCase()+t.slice(1);r.prototype[l]=function(u,d,c){if(arguments.length<3)throw new Q(`Graph.${l}: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.`);let h=c;return this[i](u,(g,v)=>{h=d(h,g,v)}),h}}function yl(r,n){const{name:t,type:e,direction:a}=n,i=t[0].toUpperCase()+t.slice(1,-1),s="find"+i;r.prototype[s]=function(u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return;u=""+u;const c=this._nodes.get(u);if(typeof c>"u")throw new Y(`Graph.${s}: could not find the "${u}" node in the graph.`);return Hr(!0,e==="mixed"?this.type:e,a,c,d)};const o="some"+i;r.prototype[o]=function(u,d){return!!this[s](u,d)};const l="every"+i;r.prototype[l]=function(u,d){return!this[s](u,(h,g)=>!d(h,g))}}function xl(r,n){const{name:t,type:e,direction:a}=n,i=t.slice(0,-1)+"Entries";r.prototype[i]=function(s){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return Ft();s=""+s;const o=this._nodes.get(s);if(typeof o>"u")throw new Y(`Graph.${i}: could not find the "${s}" node in the graph.`);return pl(e==="mixed"?this.type:e,a,o)}}function _l(r){gl.forEach(n=>{ml(r,n),bl(r,n),yl(r,n),xl(r,n)})}function hn(r,n,t,e,a){const i=e._nodes.values(),s=e.type;let o,l,u,d,c,h;for(;o=i.next(),o.done!==!0;){let g=!1;if(l=o.value,s!=="undirected"){d=l.out;for(u in d){c=d[u];do h=c.target,g=!0,a(l.key,h.key,l.attributes,h.attributes,c.key,c.attributes,c.undirected),c=c.next;while(c)}}if(s!=="directed"){d=l.undirected;for(u in d)if(!(n&&l.key>u)){c=d[u];do h=c.target,h.key!==u&&(h=c.source),g=!0,a(l.key,h.key,l.attributes,h.attributes,c.key,c.attributes,c.undirected),c=c.next;while(c)}}t&&!g&&a(l.key,null,l.attributes,null,null,null,null)}}function Tl(r,n){const t={key:r};return ji(n.attributes)||(t.attributes=Pe({},n.attributes)),t}function Sl(r,n,t){const e={key:n,source:t.source.key,target:t.target.key};return ji(t.attributes)||(e.attributes=Pe({},t.attributes)),r==="mixed"&&t.undirected&&(e.undirected=!0),e}function El(r){if(!ze(r))throw new Q('Graph.import: invalid serialized node. A serialized node should be a plain object with at least a "key" property.');if(!("key"in r))throw new Q("Graph.import: serialized node is missing its key.");if("attributes"in r&&(!ze(r.attributes)||r.attributes===null))throw new Q("Graph.import: invalid attributes. Attributes should be a plain object, null or omitted.")}function wl(r){if(!ze(r))throw new Q('Graph.import: invalid serialized edge. A serialized edge should be a plain object with at least a "source" & "target" property.');if(!("source"in r))throw new Q("Graph.import: serialized edge is missing its source.");if(!("target"in r))throw new Q("Graph.import: serialized edge is missing its target.");if("attributes"in r&&(!ze(r.attributes)||r.attributes===null))throw new Q("Graph.import: invalid attributes. Attributes should be a plain object, null or omitted.");if("undirected"in r&&typeof r.undirected!="boolean")throw new Q("Graph.import: invalid undirectedness information. Undirected should be boolean or omitted.")}const Al=Ds(),Rl=new Set(["directed","undirected","mixed"]),xa=new Set(["domain","_events","_eventsCount","_maxListeners"]),Dl=[{name:r=>`${r}Edge`,generateKey:!0},{name:r=>`${r}DirectedEdge`,generateKey:!0,type:"directed"},{name:r=>`${r}UndirectedEdge`,generateKey:!0,type:"undirected"},{name:r=>`${r}EdgeWithKey`},{name:r=>`${r}DirectedEdgeWithKey`,type:"directed"},{name:r=>`${r}UndirectedEdgeWithKey`,type:"undirected"}],Cl={allowSelfLoops:!0,multi:!1,type:"mixed"};function kl(r,n,t){if(t&&!ze(t))throw new Q(`Graph.addNode: invalid attributes. Expecting an object but got "${t}"`);if(n=""+n,t=t||{},r._nodes.has(n))throw new ae(`Graph.addNode: the "${n}" node already exist in the graph.`);const e=new r.NodeDataClass(n,t);return r._nodes.set(n,e),r.emit("nodeAdded",{key:n,attributes:t}),e}function _a(r,n,t){const e=new r.NodeDataClass(n,t);return r._nodes.set(n,e),r.emit("nodeAdded",{key:n,attributes:t}),e}function Zi(r,n,t,e,a,i,s,o){if(!e&&r.type==="undirected")throw new ae(`Graph.${n}: you cannot add a directed edge to an undirected graph. Use the #.addEdge or #.addUndirectedEdge instead.`);if(e&&r.type==="directed")throw new ae(`Graph.${n}: you cannot add an undirected edge to a directed graph. Use the #.addEdge or #.addDirectedEdge instead.`);if(o&&!ze(o))throw new Q(`Graph.${n}: invalid attributes. Expecting an object but got "${o}"`);if(i=""+i,s=""+s,o=o||{},!r.allowSelfLoops&&i===s)throw new ae(`Graph.${n}: source & target are the same ("${i}"), thus creating a loop explicitly forbidden by this graph 'allowSelfLoops' option set to false.`);const l=r._nodes.get(i),u=r._nodes.get(s);if(!l)throw new Y(`Graph.${n}: source node "${i}" not found.`);if(!u)throw new Y(`Graph.${n}: target node "${s}" not found.`);const d={key:null,undirected:e,source:i,target:s,attributes:o};if(t)a=r._edgeKeyGenerator();else if(a=""+a,r._edges.has(a))throw new ae(`Graph.${n}: the "${a}" edge already exists in the graph.`);if(!r.multi&&(e?typeof l.undirected[s]<"u":typeof l.out[s]<"u"))throw new ae(`Graph.${n}: an edge linking "${i}" to "${s}" already exists. If you really want to add multiple edges linking those nodes, you should create a multi graph by using the 'multi' option.`);const c=new Nt(e,a,l,u,o);r._edges.set(a,c);const h=i===s;return e?(l.undirectedDegree++,u.undirectedDegree++,h&&(l.undirectedLoops++,r._undirectedSelfLoopCount++)):(l.outDegree++,u.inDegree++,h&&(l.directedLoops++,r._directedSelfLoopCount++)),r.multi?c.attachMulti():c.attach(),e?r._undirectedSize++:r._directedSize++,d.key=a,r.emit("edgeAdded",d),a}function Ll(r,n,t,e,a,i,s,o,l){if(!e&&r.type==="undirected")throw new ae(`Graph.${n}: you cannot merge/update a directed edge to an undirected graph. Use the #.mergeEdge/#.updateEdge or #.addUndirectedEdge instead.`);if(e&&r.type==="directed")throw new ae(`Graph.${n}: you cannot merge/update an undirected edge to a directed graph. Use the #.mergeEdge/#.updateEdge or #.addDirectedEdge instead.`);if(o){if(l){if(typeof o!="function")throw new Q(`Graph.${n}: invalid updater function. Expecting a function but got "${o}"`)}else if(!ze(o))throw new Q(`Graph.${n}: invalid attributes. Expecting an object but got "${o}"`)}i=""+i,s=""+s;let u;if(l&&(u=o,o=void 0),!r.allowSelfLoops&&i===s)throw new ae(`Graph.${n}: source & target are the same ("${i}"), thus creating a loop explicitly forbidden by this graph 'allowSelfLoops' option set to false.`);let d=r._nodes.get(i),c=r._nodes.get(s),h,g;if(!t&&(h=r._edges.get(a),h)){if((h.source.key!==i||h.target.key!==s)&&(!e||h.source.key!==s||h.target.key!==i))throw new ae(`Graph.${n}: inconsistency detected when attempting to merge the "${a}" edge with "${i}" source & "${s}" target vs. ("${h.source.key}", "${h.target.key}").`);g=h}if(!g&&!r.multi&&d&&(g=e?d.undirected[s]:d.out[s]),g){const b=[g.key,!1,!1,!1];if(l?!u:!o)return b;if(l){const y=g.attributes;g.attributes=u(y),r.emit("edgeAttributesUpdated",{type:"replace",key:g.key,attributes:g.attributes})}else Pe(g.attributes,o),r.emit("edgeAttributesUpdated",{type:"merge",key:g.key,attributes:g.attributes,data:o});return b}o=o||{},l&&u&&(o=u(o));const v={key:null,undirected:e,source:i,target:s,attributes:o};if(t)a=r._edgeKeyGenerator();else if(a=""+a,r._edges.has(a))throw new ae(`Graph.${n}: the "${a}" edge already exists in the graph.`);let _=!1,m=!1;d||(d=_a(r,i,{}),_=!0,i===s&&(c=d,m=!0)),c||(c=_a(r,s,{}),m=!0),h=new Nt(e,a,d,c,o),r._edges.set(a,h);const f=i===s;return e?(d.undirectedDegree++,c.undirectedDegree++,f&&(d.undirectedLoops++,r._undirectedSelfLoopCount++)):(d.outDegree++,c.inDegree++,f&&(d.directedLoops++,r._directedSelfLoopCount++)),r.multi?h.attachMulti():h.attach(),e?r._undirectedSize++:r._directedSize++,v.key=a,r.emit("edgeAdded",v),[a,!0,_,m]}function _t(r,n){r._edges.delete(n.key);const{source:t,target:e,attributes:a}=n,i=n.undirected,s=t===e;i?(t.undirectedDegree--,e.undirectedDegree--,s&&(t.undirectedLoops--,r._undirectedSelfLoopCount--)):(t.outDegree--,e.inDegree--,s&&(t.directedLoops--,r._directedSelfLoopCount--)),r.multi?n.detachMulti():n.detach(),i?r._undirectedSize--:r._directedSize--,r.emit("edgeDropped",{key:n.key,attributes:a,source:t.key,target:e.key,undirected:i})}class Re extends Br.EventEmitter{constructor(n){if(super(),n=Pe({},Cl,n),typeof n.multi!="boolean")throw new Q(`Graph.constructor: invalid 'multi' option. Expecting a boolean but got "${n.multi}".`);if(!Rl.has(n.type))throw new Q(`Graph.constructor: invalid 'type' option. Should be one of "mixed", "directed" or "undirected" but got "${n.type}".`);if(typeof n.allowSelfLoops!="boolean")throw new Q(`Graph.constructor: invalid 'allowSelfLoops' option. Expecting a boolean but got "${n.allowSelfLoops}".`);const t=n.type==="mixed"?Hi:n.type==="directed"?$i:Vi;Ue(this,"NodeDataClass",t);const e="geid_"+Al()+"_";let a=0;const i=()=>{let s;do s=e+a++;while(this._edges.has(s));return s};Ue(this,"_attributes",{}),Ue(this,"_nodes",new Map),Ue(this,"_edges",new Map),Ue(this,"_directedSize",0),Ue(this,"_undirectedSize",0),Ue(this,"_directedSelfLoopCount",0),Ue(this,"_undirectedSelfLoopCount",0),Ue(this,"_edgeKeyGenerator",i),Ue(this,"_options",n),xa.forEach(s=>Ue(this,s,this[s])),Ve(this,"order",()=>this._nodes.size),Ve(this,"size",()=>this._edges.size),Ve(this,"directedSize",()=>this._directedSize),Ve(this,"undirectedSize",()=>this._undirectedSize),Ve(this,"selfLoopCount",()=>this._directedSelfLoopCount+this._undirectedSelfLoopCount),Ve(this,"directedSelfLoopCount",()=>this._directedSelfLoopCount),Ve(this,"undirectedSelfLoopCount",()=>this._undirectedSelfLoopCount),Ve(this,"multi",this._options.multi),Ve(this,"type",this._options.type),Ve(this,"allowSelfLoops",this._options.allowSelfLoops),Ve(this,"implementation",()=>"graphology")}_resetInstanceCounters(){this._directedSize=0,this._undirectedSize=0,this._directedSelfLoopCount=0,this._undirectedSelfLoopCount=0}hasNode(n){return this._nodes.has(""+n)}hasDirectedEdge(n,t){if(this.type==="undirected")return!1;if(arguments.length===1){const e=""+n,a=this._edges.get(e);return!!a&&!a.undirected}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?e.out.hasOwnProperty(t):!1}throw new Q(`Graph.hasDirectedEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}hasUndirectedEdge(n,t){if(this.type==="directed")return!1;if(arguments.length===1){const e=""+n,a=this._edges.get(e);return!!a&&a.undirected}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?e.undirected.hasOwnProperty(t):!1}throw new Q(`Graph.hasDirectedEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}hasEdge(n,t){if(arguments.length===1){const e=""+n;return this._edges.has(e)}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?typeof e.out<"u"&&e.out.hasOwnProperty(t)||typeof e.undirected<"u"&&e.undirected.hasOwnProperty(t):!1}throw new Q(`Graph.hasEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}directedEdge(n,t){if(this.type==="undirected")return;if(n=""+n,t=""+t,this.multi)throw new ae("Graph.directedEdge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.directedEdges instead.");const e=this._nodes.get(n);if(!e)throw new Y(`Graph.directedEdge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new Y(`Graph.directedEdge: could not find the "${t}" target node in the graph.`);const a=e.out&&e.out[t]||void 0;if(a)return a.key}undirectedEdge(n,t){if(this.type==="directed")return;if(n=""+n,t=""+t,this.multi)throw new ae("Graph.undirectedEdge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.undirectedEdges instead.");const e=this._nodes.get(n);if(!e)throw new Y(`Graph.undirectedEdge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new Y(`Graph.undirectedEdge: could not find the "${t}" target node in the graph.`);const a=e.undirected&&e.undirected[t]||void 0;if(a)return a.key}edge(n,t){if(this.multi)throw new ae("Graph.edge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.edges instead.");n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.edge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new Y(`Graph.edge: could not find the "${t}" target node in the graph.`);const a=e.out&&e.out[t]||e.undirected&&e.undirected[t]||void 0;if(a)return a.key}areDirectedNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areDirectedNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.in||t in e.out}areOutNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areOutNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.out}areInNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areInNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.in}areUndirectedNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areUndirectedNeighbors: could not find the "${n}" node in the graph.`);return this.type==="directed"?!1:t in e.undirected}areNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&(t in e.in||t in e.out)||this.type!=="directed"&&t in e.undirected}areInboundNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areInboundNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&t in e.in||this.type!=="directed"&&t in e.undirected}areOutboundNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areOutboundNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&t in e.out||this.type!=="directed"&&t in e.undirected}inDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.inDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree}outDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.outDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.outDegree}directedDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.directedDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree+t.outDegree}undirectedDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.undirectedDegree: could not find the "${n}" node in the graph.`);return this.type==="directed"?0:t.undirectedDegree}inboundDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.inboundDegree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.inDegree),e}outboundDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.outboundDegree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.outDegree),e}degree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.degree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.inDegree+t.outDegree),e}inDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.inDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree-t.directedLoops}outDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.outDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.outDegree-t.directedLoops}directedDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.directedDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree+t.outDegree-t.directedLoops*2}undirectedDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.undirectedDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="directed"?0:t.undirectedDegree-t.undirectedLoops*2}inboundDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.inboundDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.inDegree,a+=t.directedLoops),e-a}outboundDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.outboundDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.outDegree,a+=t.directedLoops),e-a}degreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.degreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.inDegree+t.outDegree,a+=t.directedLoops*2),e-a}source(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.source: could not find the "${n}" edge in the graph.`);return t.source.key}target(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.target: could not find the "${n}" edge in the graph.`);return t.target.key}extremities(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.extremities: could not find the "${n}" edge in the graph.`);return[t.source.key,t.target.key]}opposite(n,t){n=""+n,t=""+t;const e=this._edges.get(t);if(!e)throw new Y(`Graph.opposite: could not find the "${t}" edge in the graph.`);const a=e.source.key,i=e.target.key;if(n===a)return i;if(n===i)return a;throw new Y(`Graph.opposite: the "${n}" node is not attached to the "${t}" edge (${a}, ${i}).`)}hasExtremity(n,t){n=""+n,t=""+t;const e=this._edges.get(n);if(!e)throw new Y(`Graph.hasExtremity: could not find the "${n}" edge in the graph.`);return e.source.key===t||e.target.key===t}isUndirected(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.isUndirected: could not find the "${n}" edge in the graph.`);return t.undirected}isDirected(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.isDirected: could not find the "${n}" edge in the graph.`);return!t.undirected}isSelfLoop(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.isSelfLoop: could not find the "${n}" edge in the graph.`);return t.source===t.target}addNode(n,t){return kl(this,n,t).key}mergeNode(n,t){if(t&&!ze(t))throw new Q(`Graph.mergeNode: invalid attributes. Expecting an object but got "${t}"`);n=""+n,t=t||{};let e=this._nodes.get(n);return e?(t&&(Pe(e.attributes,t),this.emit("nodeAttributesUpdated",{type:"merge",key:n,attributes:e.attributes,data:t})),[n,!1]):(e=new this.NodeDataClass(n,t),this._nodes.set(n,e),this.emit("nodeAdded",{key:n,attributes:t}),[n,!0])}updateNode(n,t){if(t&&typeof t!="function")throw new Q(`Graph.updateNode: invalid updater function. Expecting a function but got "${t}"`);n=""+n;let e=this._nodes.get(n);if(e){if(t){const i=e.attributes;e.attributes=t(i),this.emit("nodeAttributesUpdated",{type:"replace",key:n,attributes:e.attributes})}return[n,!1]}const a=t?t({}):{};return e=new this.NodeDataClass(n,a),this._nodes.set(n,e),this.emit("nodeAdded",{key:n,attributes:a}),[n,!0]}dropNode(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.dropNode: could not find the "${n}" node in the graph.`);let e;if(this.type!=="undirected"){for(const a in t.out){e=t.out[a];do _t(this,e),e=e.next;while(e)}for(const a in t.in){e=t.in[a];do _t(this,e),e=e.next;while(e)}}if(this.type!=="directed")for(const a in t.undirected){e=t.undirected[a];do _t(this,e),e=e.next;while(e)}this._nodes.delete(n),this.emit("nodeDropped",{key:n,attributes:t.attributes})}dropEdge(n){let t;if(arguments.length>1){const e=""+arguments[0],a=""+arguments[1];if(t=He(this,e,a,this.type),!t)throw new Y(`Graph.dropEdge: could not find the "${e}" -> "${a}" edge in the graph.`)}else if(n=""+n,t=this._edges.get(n),!t)throw new Y(`Graph.dropEdge: could not find the "${n}" edge in the graph.`);return _t(this,t),this}dropDirectedEdge(n,t){if(arguments.length<2)throw new ae("Graph.dropDirectedEdge: it does not make sense to try and drop a directed edge by key. What if the edge with this key is undirected? Use #.dropEdge for this purpose instead.");if(this.multi)throw new ae("Graph.dropDirectedEdge: cannot use a {source,target} combo when dropping an edge in a MultiGraph since we cannot infer the one you want to delete as there could be multiple ones.");n=""+n,t=""+t;const e=He(this,n,t,"directed");if(!e)throw new Y(`Graph.dropDirectedEdge: could not find a "${n}" -> "${t}" edge in the graph.`);return _t(this,e),this}dropUndirectedEdge(n,t){if(arguments.length<2)throw new ae("Graph.dropUndirectedEdge: it does not make sense to drop a directed edge by key. What if the edge with this key is undirected? Use #.dropEdge for this purpose instead.");if(this.multi)throw new ae("Graph.dropUndirectedEdge: cannot use a {source,target} combo when dropping an edge in a MultiGraph since we cannot infer the one you want to delete as there could be multiple ones.");const e=He(this,n,t,"undirected");if(!e)throw new Y(`Graph.dropUndirectedEdge: could not find a "${n}" -> "${t}" edge in the graph.`);return _t(this,e),this}clear(){this._edges.clear(),this._nodes.clear(),this._resetInstanceCounters(),this.emit("cleared")}clearEdges(){const n=this._nodes.values();let t;for(;t=n.next(),t.done!==!0;)t.value.clear();this._edges.clear(),this._resetInstanceCounters(),this.emit("edgesCleared")}getAttribute(n){return this._attributes[n]}getAttributes(){return this._attributes}hasAttribute(n){return this._attributes.hasOwnProperty(n)}setAttribute(n,t){return this._attributes[n]=t,this.emit("attributesUpdated",{type:"set",attributes:this._attributes,name:n}),this}updateAttribute(n,t){if(typeof t!="function")throw new Q("Graph.updateAttribute: updater should be a function.");const e=this._attributes[n];return this._attributes[n]=t(e),this.emit("attributesUpdated",{type:"set",attributes:this._attributes,name:n}),this}removeAttribute(n){return delete this._attributes[n],this.emit("attributesUpdated",{type:"remove",attributes:this._attributes,name:n}),this}replaceAttributes(n){if(!ze(n))throw new Q("Graph.replaceAttributes: provided attributes are not a plain object.");return this._attributes=n,this.emit("attributesUpdated",{type:"replace",attributes:this._attributes}),this}mergeAttributes(n){if(!ze(n))throw new Q("Graph.mergeAttributes: provided attributes are not a plain object.");return Pe(this._attributes,n),this.emit("attributesUpdated",{type:"merge",attributes:this._attributes,data:n}),this}updateAttributes(n){if(typeof n!="function")throw new Q("Graph.updateAttributes: provided updater is not a function.");return this._attributes=n(this._attributes),this.emit("attributesUpdated",{type:"update",attributes:this._attributes}),this}updateEachNodeAttributes(n,t){if(typeof n!="function")throw new Q("Graph.updateEachNodeAttributes: expecting an updater function.");if(t&&!ya(t))throw new Q("Graph.updateEachNodeAttributes: invalid hints. Expecting an object having the following shape: {attributes?: [string]}");const e=this._nodes.values();let a,i;for(;a=e.next(),a.done!==!0;)i=a.value,i.attributes=n(i.key,i.attributes);this.emit("eachNodeAttributesUpdated",{hints:t||null})}updateEachEdgeAttributes(n,t){if(typeof n!="function")throw new Q("Graph.updateEachEdgeAttributes: expecting an updater function.");if(t&&!ya(t))throw new Q("Graph.updateEachEdgeAttributes: invalid hints. Expecting an object having the following shape: {attributes?: [string]}");const e=this._edges.values();let a,i,s,o;for(;a=e.next(),a.done!==!0;)i=a.value,s=i.source,o=i.target,i.attributes=n(i.key,i.attributes,s.key,o.key,s.attributes,o.attributes,i.undirected);this.emit("eachEdgeAttributesUpdated",{hints:t||null})}forEachAdjacencyEntry(n){if(typeof n!="function")throw new Q("Graph.forEachAdjacencyEntry: expecting a callback.");hn(!1,!1,!1,this,n)}forEachAdjacencyEntryWithOrphans(n){if(typeof n!="function")throw new Q("Graph.forEachAdjacencyEntryWithOrphans: expecting a callback.");hn(!1,!1,!0,this,n)}forEachAssymetricAdjacencyEntry(n){if(typeof n!="function")throw new Q("Graph.forEachAssymetricAdjacencyEntry: expecting a callback.");hn(!1,!0,!1,this,n)}forEachAssymetricAdjacencyEntryWithOrphans(n){if(typeof n!="function")throw new Q("Graph.forEachAssymetricAdjacencyEntryWithOrphans: expecting a callback.");hn(!1,!0,!0,this,n)}nodes(){return Array.from(this._nodes.keys())}forEachNode(n){if(typeof n!="function")throw new Q("Graph.forEachNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)a=e.value,n(a.key,a.attributes)}findNode(n){if(typeof n!="function")throw new Q("Graph.findNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,n(a.key,a.attributes))return a.key}mapNodes(n){if(typeof n!="function")throw new Q("Graph.mapNode: expecting a callback.");const t=this._nodes.values();let e,a;const i=new Array(this.order);let s=0;for(;e=t.next(),e.done!==!0;)a=e.value,i[s++]=n(a.key,a.attributes);return i}someNode(n){if(typeof n!="function")throw new Q("Graph.someNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,n(a.key,a.attributes))return!0;return!1}everyNode(n){if(typeof n!="function")throw new Q("Graph.everyNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,!n(a.key,a.attributes))return!1;return!0}filterNodes(n){if(typeof n!="function")throw new Q("Graph.filterNodes: expecting a callback.");const t=this._nodes.values();let e,a;const i=[];for(;e=t.next(),e.done!==!0;)a=e.value,n(a.key,a.attributes)&&i.push(a.key);return i}reduceNodes(n,t){if(typeof n!="function")throw new Q("Graph.reduceNodes: expecting a callback.");if(arguments.length<2)throw new Q("Graph.reduceNodes: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.");let e=t;const a=this._nodes.values();let i,s;for(;i=a.next(),i.done!==!0;)s=i.value,e=n(e,s.key,s.attributes);return e}nodeEntries(){const n=this._nodes.values();return{[Symbol.iterator](){return this},next(){const t=n.next();if(t.done)return t;const e=t.value;return{value:{node:e.key,attributes:e.attributes},done:!1}}}}export(){const n=new Array(this._nodes.size);let t=0;this._nodes.forEach((a,i)=>{n[t++]=Tl(i,a)});const e=new Array(this._edges.size);return t=0,this._edges.forEach((a,i)=>{e[t++]=Sl(this.type,i,a)}),{options:{type:this.type,multi:this.multi,allowSelfLoops:this.allowSelfLoops},attributes:this.getAttributes(),nodes:n,edges:e}}import(n,t=!1){if(n instanceof Re)return n.forEachNode((l,u)=>{t?this.mergeNode(l,u):this.addNode(l,u)}),n.forEachEdge((l,u,d,c,h,g,v)=>{t?v?this.mergeUndirectedEdgeWithKey(l,d,c,u):this.mergeDirectedEdgeWithKey(l,d,c,u):v?this.addUndirectedEdgeWithKey(l,d,c,u):this.addDirectedEdgeWithKey(l,d,c,u)}),this;if(!ze(n))throw new Q("Graph.import: invalid argument. Expecting a serialized graph or, alternatively, a Graph instance.");if(n.attributes){if(!ze(n.attributes))throw new Q("Graph.import: invalid attributes. Expecting a plain object.");t?this.mergeAttributes(n.attributes):this.replaceAttributes(n.attributes)}let e,a,i,s,o;if(n.nodes){if(i=n.nodes,!Array.isArray(i))throw new Q("Graph.import: invalid nodes. Expecting an array.");for(e=0,a=i.length;e<a;e++){s=i[e],El(s);const{key:l,attributes:u}=s;t?this.mergeNode(l,u):this.addNode(l,u)}}if(n.edges){let l=!1;if(this.type==="undirected"&&(l=!0),i=n.edges,!Array.isArray(i))throw new Q("Graph.import: invalid edges. Expecting an array.");for(e=0,a=i.length;e<a;e++){o=i[e],wl(o);const{source:u,target:d,attributes:c,undirected:h=l}=o;let g;"key"in o?(g=t?h?this.mergeUndirectedEdgeWithKey:this.mergeDirectedEdgeWithKey:h?this.addUndirectedEdgeWithKey:this.addDirectedEdgeWithKey,g.call(this,o.key,u,d,c)):(g=t?h?this.mergeUndirectedEdge:this.mergeDirectedEdge:h?this.addUndirectedEdge:this.addDirectedEdge,g.call(this,u,d,c))}}return this}nullCopy(n){const t=new Re(Pe({},this._options,n));return t.replaceAttributes(Pe({},this.getAttributes())),t}emptyCopy(n){const t=this.nullCopy(n);return this._nodes.forEach((e,a)=>{const i=Pe({},e.attributes);e=new t.NodeDataClass(a,i),t._nodes.set(a,e)}),t}copy(n){if(n=n||{},typeof n.type=="string"&&n.type!==this.type&&n.type!=="mixed")throw new ae(`Graph.copy: cannot create an incompatible copy from "${this.type}" type to "${n.type}" because this would mean losing information about the current graph.`);if(typeof n.multi=="boolean"&&n.multi!==this.multi&&n.multi!==!0)throw new ae("Graph.copy: cannot create an incompatible copy by downgrading a multi graph to a simple one because this would mean losing information about the current graph.");if(typeof n.allowSelfLoops=="boolean"&&n.allowSelfLoops!==this.allowSelfLoops&&n.allowSelfLoops!==!0)throw new ae("Graph.copy: cannot create an incompatible copy from a graph allowing self loops to one that does not because this would mean losing information about the current graph.");const t=this.emptyCopy(n),e=this._edges.values();let a,i;for(;a=e.next(),a.done!==!0;)i=a.value,Zi(t,"copy",!1,i.undirected,i.key,i.source.key,i.target.key,Pe({},i.attributes));return t}toJSON(){return this.export()}toString(){return"[object Graph]"}inspect(){const n={};this._nodes.forEach((i,s)=>{n[s]=i.attributes});const t={},e={};this._edges.forEach((i,s)=>{const o=i.undirected?"--":"->";let l="",u=i.source.key,d=i.target.key,c;i.undirected&&u>d&&(c=u,u=d,d=c);const h=`(${u})${o}(${d})`;s.startsWith("geid_")?this.multi&&(typeof e[h]>"u"?e[h]=0:e[h]++,l+=`${e[h]}. `):l+=`[${s}]: `,l+=h,t[l]=i.attributes});const a={};for(const i in this)this.hasOwnProperty(i)&&!xa.has(i)&&typeof this[i]!="function"&&typeof i!="symbol"&&(a[i]=this[i]);return a.attributes=this._attributes,a.nodes=n,a.edges=t,Ue(a,"constructor",this.constructor),a}}typeof Symbol<"u"&&(Re.prototype[Symbol.for("nodejs.util.inspect.custom")]=Re.prototype.inspect);Dl.forEach(r=>{["add","merge","update"].forEach(n=>{const t=r.name(n),e=n==="add"?Zi:Ll;r.generateKey?Re.prototype[t]=function(a,i,s){return e(this,t,!0,(r.type||this.type)==="undirected",null,a,i,s,n==="update")}:Re.prototype[t]=function(a,i,s,o){return e(this,t,!1,(r.type||this.type)==="undirected",a,i,s,o,n==="update")}})});Bs(Re);Zs(Re);fl(Re);_l(Re);class Qi extends Re{constructor(n){const t=Pe({type:"directed"},n);if("multi"in t&&t.multi!==!1)throw new Q("DirectedGraph.from: inconsistent indication that the graph should be multi in given options!");if(t.type!=="directed")throw new Q('DirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class Ji extends Re{constructor(n){const t=Pe({type:"undirected"},n);if("multi"in t&&t.multi!==!1)throw new Q("UndirectedGraph.from: inconsistent indication that the graph should be multi in given options!");if(t.type!=="undirected")throw new Q('UndirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class eo extends Re{constructor(n){const t=Pe({multi:!0},n);if("multi"in t&&t.multi!==!0)throw new Q("MultiGraph.from: inconsistent indication that the graph should be simple in given options!");super(t)}}class to extends Re{constructor(n){const t=Pe({type:"directed",multi:!0},n);if("multi"in t&&t.multi!==!0)throw new Q("MultiDirectedGraph.from: inconsistent indication that the graph should be simple in given options!");if(t.type!=="directed")throw new Q('MultiDirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class no extends Re{constructor(n){const t=Pe({type:"undirected",multi:!0},n);if("multi"in t&&t.multi!==!0)throw new Q("MultiUndirectedGraph.from: inconsistent indication that the graph should be simple in given options!");if(t.type!=="undirected")throw new Q('MultiUndirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}function Gt(r){r.from=function(n,t){const e=Pe({},n.options,t),a=new r(e);return a.import(n),a}}Gt(Re);Gt(Qi);Gt(Ji);Gt(eo);Gt(to);Gt(no);Re.Graph=Re;Re.DirectedGraph=Qi;Re.UndirectedGraph=Ji;Re.MultiGraph=eo;Re.MultiDirectedGraph=to;Re.MultiUndirectedGraph=no;Re.InvalidArgumentsGraphError=Q;Re.NotFoundGraphError=Y;Re.UsageGraphError=ae;var Zn,Ta;function ro(){if(Ta)return Zn;Ta=1;function r(t){return!t||typeof t!="object"||typeof t=="function"||Array.isArray(t)||t instanceof Set||t instanceof Map||t instanceof RegExp||t instanceof Date}function n(t,e){t=t||{};var a={};for(var i in e){var s=t[i],o=e[i];if(!r(o)){a[i]=n(s,o);continue}s===void 0?a[i]=o:a[i]=s}return a}return Zn=n,Zn}var Qn,Sa;function zn(){return Sa||(Sa=1,Qn=function(n){return n!==null&&typeof n=="object"&&typeof n.addUndirectedEdgeWithKey=="function"&&typeof n.dropNode=="function"&&typeof n.multi=="boolean"}),Qn}var Jn,Ea;function Pl(){if(Ea)return Jn;Ea=1;var r=zn();return Jn=function(t){if(!r(t))throw new Error("graphology-utils/infer-type: expecting a valid graphology instance.");var e=t.type;return e!=="mixed"?e:t.directedSize===0&&t.undirectedSize===0||t.directedSize>0&&t.undirectedSize>0?"mixed":t.directedSize>0?"directed":"undirected"},Jn}var er,wa;function ao(){if(wa)return er;wa=1;function r(n){if(typeof n!="function")throw new Error("obliterator/iterator: expecting a function!");this.next=n}return typeof Symbol<"u"&&(r.prototype[Symbol.iterator]=function(){return this}),r.of=function(){var n=arguments,t=n.length,e=0;return new r(function(){return e>=t?{done:!0}:{done:!1,value:n[e++]}})},r.empty=function(){var n=new r(function(){return{done:!0}});return n},r.fromSequence=function(n){var t=0,e=n.length;return new r(function(){return t>=e?{done:!0}:{done:!1,value:n[t++]}})},r.is=function(n){return n instanceof r?!0:typeof n=="object"&&n!==null&&typeof n.next=="function"},er=r,er}var tr={},Aa;function $r(){return Aa||(Aa=1,(function(r){var n=Math.pow(2,8)-1,t=Math.pow(2,16)-1,e=Math.pow(2,32)-1,a=Math.pow(2,7)-1,i=Math.pow(2,15)-1,s=Math.pow(2,31)-1;r.getPointerArray=function(l){var u=l-1;if(u<=n)return Uint8Array;if(u<=t)return Uint16Array;if(u<=e)return Uint32Array;throw new Error("mnemonist: Pointer Array of size > 4294967295 is not supported.")},r.getSignedPointerArray=function(l){var u=l-1;return u<=a?Int8Array:u<=i?Int16Array:u<=s?Int32Array:Float64Array},r.getNumberType=function(l){return l===(l|0)?Math.sign(l)===-1?l<=127&&l>=-128?Int8Array:l<=32767&&l>=-32768?Int16Array:Int32Array:l<=255?Uint8Array:l<=65535?Uint16Array:Uint32Array:Float64Array};var o={Uint8Array:1,Int8Array:2,Uint16Array:3,Int16Array:4,Uint32Array:5,Int32Array:6,Float32Array:7,Float64Array:8};r.getMinimalRepresentation=function(l,u){var d=null,c=0,h,g,v,_,m;for(_=0,m=l.length;_<m;_++)v=u?u(l[_]):l[_],g=r.getNumberType(v),h=o[g.name],h>c&&(c=h,d=g);return d},r.isTypedArray=function(l){return typeof ArrayBuffer<"u"&&ArrayBuffer.isView(l)},r.concat=function(){var l=0,u,d,c;for(u=0,c=arguments.length;u<c;u++)l+=arguments[u].length;var h=new arguments[0].constructor(l);for(u=0,d=0;u<c;u++)h.set(arguments[u],d),d+=arguments[u].length;return h},r.indices=function(l){for(var u=r.getPointerArray(l),d=new u(l),c=0;c<l;c++)d[c]=c;return d}})(tr)),tr}var nr,Ra;function Il(){if(Ra)return nr;Ra=1;var r=ao(),n=$r().getPointerArray;function t(e,a){arguments.length<2&&(a=e,e=Array);var i=n(a);this.size=0,this.length=a,this.dense=new i(a),this.sparse=new i(a),this.vals=new e(a)}return t.prototype.clear=function(){this.size=0},t.prototype.has=function(e){var a=this.sparse[e];return a<this.size&&this.dense[a]===e},t.prototype.get=function(e){var a=this.sparse[e];if(a<this.size&&this.dense[a]===e)return this.vals[a]},t.prototype.set=function(e,a){var i=this.sparse[e];return i<this.size&&this.dense[i]===e?(this.vals[i]=a,this):(this.dense[this.size]=e,this.sparse[e]=this.size,this.vals[this.size]=a,this.size++,this)},t.prototype.delete=function(e){var a=this.sparse[e];return a>=this.size||this.dense[a]!==e?!1:(a=this.dense[this.size-1],this.dense[this.sparse[e]]=a,this.sparse[a]=this.sparse[e],this.size--,!0)},t.prototype.forEach=function(e,a){a=arguments.length>1?a:this;for(var i=0;i<this.size;i++)e.call(a,this.vals[i],this.dense[i])},t.prototype.keys=function(){var e=this.size,a=this.dense,i=0;return new r(function(){if(i<e){var s=a[i];return i++,{value:s}}return{done:!0}})},t.prototype.values=function(){var e=this.size,a=this.vals,i=0;return new r(function(){if(i<e){var s=a[i];return i++,{value:s}}return{done:!0}})},t.prototype.entries=function(){var e=this.size,a=this.dense,i=this.vals,s=0;return new r(function(){if(s<e){var o=[a[s],i[s]];return s++,{value:o}}return{done:!0}})},typeof Symbol<"u"&&(t.prototype[Symbol.iterator]=t.prototype.entries),t.prototype.inspect=function(){for(var e=new Map,a=0;a<this.size;a++)e.set(this.dense[a],this.vals[a]);return Object.defineProperty(e,"constructor",{value:t,enumerable:!1}),e.length=this.length,this.vals.constructor!==Array&&(e.type=this.vals.constructor.name),e},typeof Symbol<"u"&&(t.prototype[Symbol.for("nodejs.util.inspect.custom")]=t.prototype.inspect),nr=t,nr}var rr,Da;function Fl(){if(Da)return rr;Da=1;var r=ao(),n=$r().getPointerArray;function t(e){var a=n(e);this.start=0,this.size=0,this.capacity=e,this.dense=new a(e),this.sparse=new a(e)}return t.prototype.clear=function(){this.start=0,this.size=0},t.prototype.has=function(e){if(this.size===0)return!1;var a=this.sparse[e],i=a<this.capacity&&a>=this.start&&a<this.start+this.size||a<(this.start+this.size)%this.capacity;return i&&this.dense[a]===e},t.prototype.enqueue=function(e){var a=this.sparse[e];if(this.size!==0){var i=a<this.capacity&&a>=this.start&&a<this.start+this.size||a<(this.start+this.size)%this.capacity;if(i&&this.dense[a]===e)return this}return a=(this.start+this.size)%this.capacity,this.dense[a]=e,this.sparse[e]=a,this.size++,this},t.prototype.dequeue=function(){if(this.size!==0){var e=this.start;this.size--,this.start++,this.start===this.capacity&&(this.start=0);var a=this.dense[e];return this.sparse[a]=this.capacity,a}},t.prototype.forEach=function(e,a){a=arguments.length>1?a:this;for(var i=this.capacity,s=this.size,o=this.start,l=0;l<s;)e.call(a,this.dense[o],l,this),o++,l++,o===i&&(o=0)},t.prototype.values=function(){var e=this.dense,a=this.capacity,i=this.size,s=this.start,o=0;return new r(function(){if(o>=i)return{done:!0};var l=e[s];return s++,o++,s===a&&(s=0),{value:l,done:!1}})},typeof Symbol<"u"&&(t.prototype[Symbol.iterator]=t.prototype.values),t.prototype.inspect=function(){var e=[];return this.forEach(function(a){e.push(a)}),Object.defineProperty(e,"constructor",{value:t,enumerable:!1}),e.capacity=this.capacity,e},typeof Symbol<"u"&&(t.prototype[Symbol.for("nodejs.util.inspect.custom")]=t.prototype.inspect),rr=t,rr}var ar,Ca;function Nl(){if(Ca)return ar;Ca=1;function r(t){return function(e){return typeof e!="number"&&(e=e.length),Math.floor(t()*e)}}var n=r(Math.random);return n.createRandomIndex=r,ar=n,ar}var fn={},Vt={},ka;function io(){if(ka)return Vt;ka=1;function r(e){return typeof e!="number"||isNaN(e)?1:e}function n(e,a){var i={},s=function(u){return typeof u>"u"?a:u};typeof a=="function"&&(s=a);var o=function(u){return s(u[e])},l=function(){return s(void 0)};return typeof e=="string"?(i.fromAttributes=o,i.fromGraph=function(u,d){return o(u.getNodeAttributes(d))},i.fromEntry=function(u,d){return o(d)}):typeof e=="function"?(i.fromAttributes=function(){throw new Error("graphology-utils/getters/createNodeValueGetter: irrelevant usage.")},i.fromGraph=function(u,d){return s(e(d,u.getNodeAttributes(d)))},i.fromEntry=function(u,d){return s(e(u,d))}):(i.fromAttributes=l,i.fromGraph=l,i.fromEntry=l),i}function t(e,a){var i={},s=function(u){return typeof u>"u"?a:u};typeof a=="function"&&(s=a);var o=function(u){return s(u[e])},l=function(){return s(void 0)};return typeof e=="string"?(i.fromAttributes=o,i.fromGraph=function(u,d){return o(u.getEdgeAttributes(d))},i.fromEntry=function(u,d){return o(d)},i.fromPartialEntry=i.fromEntry,i.fromMinimalEntry=i.fromEntry):typeof e=="function"?(i.fromAttributes=function(){throw new Error("graphology-utils/getters/createEdgeValueGetter: irrelevant usage.")},i.fromGraph=function(u,d){var c=u.extremities(d);return s(e(d,u.getEdgeAttributes(d),c[0],c[1],u.getNodeAttributes(c[0]),u.getNodeAttributes(c[1]),u.isUndirected(d)))},i.fromEntry=function(u,d,c,h,g,v,_){return s(e(u,d,c,h,g,v,_))},i.fromPartialEntry=function(u,d,c,h){return s(e(u,d,c,h))},i.fromMinimalEntry=function(u,d){return s(e(u,d))}):(i.fromAttributes=l,i.fromGraph=l,i.fromEntry=l,i.fromMinimalEntry=l),i}return Vt.createNodeValueGetter=n,Vt.createEdgeValueGetter=t,Vt.createEdgeWeightGetter=function(e){return t(e,r)},Vt}var La;function Gl(){if(La)return fn;La=1;var r=$r(),n=ro(),t=io().createEdgeWeightGetter,e=Symbol.for("nodejs.util.inspect.custom"),a={getEdgeWeight:"weight",keepDendrogram:!1,resolution:1};function i(o,l){l=n(l,a);var u=l.resolution,d=t(l.getEdgeWeight).fromEntry,c=(o.size-o.selfLoopCount)*2,h=r.getPointerArray(c),g=r.getPointerArray(o.order+1),v=l.getEdgeWeight?Float64Array:r.getPointerArray(o.size*2);this.C=o.order,this.M=0,this.E=c,this.U=0,this.resolution=u,this.level=0,this.graph=o,this.nodes=new Array(o.order),this.keepDendrogram=l.keepDendrogram,this.neighborhood=new g(c),this.weights=new v(c),this.loops=new v(o.order),this.starts=new h(o.order+1),this.belongings=new g(o.order),this.dendrogram=[],this.mapping=null,this.counts=new g(o.order),this.unused=new g(o.order),this.totalWeights=new v(o.order);var _={},m,f=0,b=0,y=this;o.forEachNode(function(p){y.nodes[f]=p,_[p]=f,b+=o.undirectedDegreeWithoutSelfLoops(p),y.starts[f]=b,y.belongings[f]=f,y.counts[f]=1,f++}),o.forEachEdge(function(p,x,T,w,A,C,R){if(m=d(p,x,T,w,A,C,R),T=_[T],w=_[w],y.M+=m,T===w)y.totalWeights[T]+=m*2,y.loops[T]=m*2;else{y.totalWeights[T]+=m,y.totalWeights[w]+=m;var G=--y.starts[T],D=--y.starts[w];y.neighborhood[G]=w,y.neighborhood[D]=T,y.weights[G]=m,y.weights[D]=m}}),this.starts[f]=this.E,this.keepDendrogram?this.dendrogram.push(this.belongings.slice()):this.mapping=this.belongings.slice()}i.prototype.isolate=function(o,l){var u=this.belongings[o];if(this.counts[u]===1)return u;var d=this.unused[--this.U],c=this.loops[o];return this.totalWeights[u]-=l+c,this.totalWeights[d]+=l+c,this.belongings[o]=d,this.counts[u]--,this.counts[d]++,d},i.prototype.move=function(o,l,u){var d=this.belongings[o],c=this.loops[o];this.totalWeights[d]-=l+c,this.totalWeights[u]+=l+c,this.belongings[o]=u;var h=this.counts[d]--===1;this.counts[u]++,h&&(this.unused[this.U++]=d)},i.prototype.computeNodeDegree=function(o){var l,u,d,c=0;for(l=this.starts[o],u=this.starts[o+1];l<u;l++)d=this.weights[l],c+=d;return c},i.prototype.expensiveIsolate=function(o){var l=this.computeNodeDegree(o);return this.isolate(o,l)},i.prototype.expensiveMove=function(o,l){var u=this.computeNodeDegree(o);this.move(o,u,l)},i.prototype.zoomOut=function(){var o=new Array(this.C-this.U),l={},u=this.nodes.length,d=0,c=0,h,g,v,_,m,f,b,y,p;for(h=0,v=this.C;h<v;h++)f=this.belongings[h],f in l||(l[f]=d,o[d]={adj:{},totalWeights:this.totalWeights[f],internalWeights:0},d++),this.belongings[h]=l[f];var x,T;if(this.keepDendrogram){for(x=this.dendrogram[this.level],T=new(r.getPointerArray(d))(u),h=0;h<u;h++)T[h]=this.belongings[x[h]];this.dendrogram.push(T)}else for(h=0;h<u;h++)this.mapping[h]=this.belongings[this.mapping[h]];for(h=0,v=this.C;h<v;h++)for(f=this.belongings[h],y=o[f],p=y.adj,y.internalWeights+=this.loops[h],g=this.starts[h],_=this.starts[h+1];g<_;g++){if(m=this.neighborhood[g],b=this.belongings[m],f===b){y.internalWeights+=this.weights[g];continue}b in p||(p[b]=0),p[b]+=this.weights[g]}for(this.C=d,m=0,f=0;f<d;f++){y=o[f],p=y.adj,f=+f,this.totalWeights[f]=y.totalWeights,this.loops[f]=y.internalWeights,this.counts[f]=1,this.starts[f]=m,this.belongings[f]=f;for(b in p)this.neighborhood[m]=+b,this.weights[m]=p[b],c++,m++}return this.starts[d]=c,this.E=c,this.U=0,this.level++,l},i.prototype.modularity=function(){var o,l,u,d,c,h=0,g=this.M*2,v=new Float64Array(this.C);for(u=0;u<this.C;u++)for(o=this.belongings[u],v[o]+=this.loops[u],d=this.starts[u],c=this.starts[u+1];d<c;d++)l=this.belongings[this.neighborhood[d]],o===l&&(v[o]+=this.weights[d]);for(u=0;u<this.C;u++)h+=v[u]/g-Math.pow(this.totalWeights[u]/g,2)*this.resolution;return h},i.prototype.delta=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u/c-h*l*this.resolution/(2*c*c)},i.prototype.deltaWithOwnCommunity=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u/c-(h-l)*l*this.resolution/(2*c*c)},i.prototype.fastDelta=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u-l*h*this.resolution/(2*c)},i.prototype.fastDeltaWithOwnCommunity=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u-l*(h-l)*this.resolution/(2*c)},i.prototype.bounds=function(o){return[this.starts[o],this.starts[o+1]]},i.prototype.project=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.starts[d],o.starts[d+1])).map(function(c){return o.nodes[c]})}),l},i.prototype.collect=function(o){arguments.length<1&&(o=this.level);var l={},u=this.keepDendrogram?this.dendrogram[o]:this.mapping,d,c;for(d=0,c=u.length;d<c;d++)l[this.nodes[d]]=u[d];return l},i.prototype.assign=function(o,l){arguments.length<2&&(l=this.level);var u=this.keepDendrogram?this.dendrogram[l]:this.mapping,d,c;for(d=0,c=u.length;d<c;d++)this.graph.setNodeAttribute(this.nodes[d],o,u[d])},i.prototype[e]=function(){var o={};Object.defineProperty(o,"constructor",{value:i,enumerable:!1}),o.C=this.C,o.M=this.M,o.E=this.E,o.U=this.U,o.resolution=this.resolution,o.level=this.level,o.nodes=this.nodes,o.starts=this.starts.slice(0,o.C+1);var l=["neighborhood","weights"],u=["counts","loops","belongings","totalWeights"],d=this;return l.forEach(function(c){o[c]=d[c].slice(0,o.E)}),u.forEach(function(c){o[c]=d[c].slice(0,o.C)}),o.unused=this.unused.slice(0,this.U),this.keepDendrogram?o.dendrogram=this.dendrogram:o.mapping=this.mapping,o};function s(o,l){l=n(l,a);var u=l.resolution,d=t(l.getEdgeWeight).fromEntry,c=(o.size-o.selfLoopCount)*2,h=r.getPointerArray(c),g=r.getPointerArray(o.order+1),v=l.getEdgeWeight?Float64Array:r.getPointerArray(o.size*2);this.C=o.order,this.M=0,this.E=c,this.U=0,this.resolution=u,this.level=0,this.graph=o,this.nodes=new Array(o.order),this.keepDendrogram=l.keepDendrogram,this.neighborhood=new g(c),this.weights=new v(c),this.loops=new v(o.order),this.starts=new h(o.order+1),this.offsets=new h(o.order),this.belongings=new g(o.order),this.dendrogram=[],this.counts=new g(o.order),this.unused=new g(o.order),this.totalInWeights=new v(o.order),this.totalOutWeights=new v(o.order);var _={},m,f=0,b=0,y=this;o.forEachNode(function(p){y.nodes[f]=p,_[p]=f,b+=o.outDegreeWithoutSelfLoops(p),y.starts[f]=b,b+=o.inDegreeWithoutSelfLoops(p),y.offsets[f]=b,y.belongings[f]=f,y.counts[f]=1,f++}),o.forEachEdge(function(p,x,T,w,A,C,R){if(m=d(p,x,T,w,A,C,R),T=_[T],w=_[w],y.M+=m,T===w)y.loops[T]+=m,y.totalInWeights[T]+=m,y.totalOutWeights[T]+=m;else{y.totalOutWeights[T]+=m,y.totalInWeights[w]+=m;var G=--y.starts[T],D=--y.offsets[w];y.neighborhood[G]=w,y.neighborhood[D]=T,y.weights[G]=m,y.weights[D]=m}}),this.starts[f]=this.E,this.keepDendrogram?this.dendrogram.push(this.belongings.slice()):this.mapping=this.belongings.slice()}return s.prototype.bounds=i.prototype.bounds,s.prototype.inBounds=function(o){return[this.offsets[o],this.starts[o+1]]},s.prototype.outBounds=function(o){return[this.starts[o],this.offsets[o]]},s.prototype.project=i.prototype.project,s.prototype.projectIn=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.offsets[d],o.starts[d+1])).map(function(c){return o.nodes[c]})}),l},s.prototype.projectOut=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.starts[d],o.offsets[d])).map(function(c){return o.nodes[c]})}),l},s.prototype.isolate=function(o,l,u){var d=this.belongings[o];if(this.counts[d]===1)return d;var c=this.unused[--this.U],h=this.loops[o];return this.totalInWeights[d]-=l+h,this.totalInWeights[c]+=l+h,this.totalOutWeights[d]-=u+h,this.totalOutWeights[c]+=u+h,this.belongings[o]=c,this.counts[d]--,this.counts[c]++,c},s.prototype.move=function(o,l,u,d){var c=this.belongings[o],h=this.loops[o];this.totalInWeights[c]-=l+h,this.totalInWeights[d]+=l+h,this.totalOutWeights[c]-=u+h,this.totalOutWeights[d]+=u+h,this.belongings[o]=d;var g=this.counts[c]--===1;this.counts[d]++,g&&(this.unused[this.U++]=c)},s.prototype.computeNodeInDegree=function(o){var l,u,d,c=0;for(l=this.offsets[o],u=this.starts[o+1];l<u;l++)d=this.weights[l],c+=d;return c},s.prototype.computeNodeOutDegree=function(o){var l,u,d,c=0;for(l=this.starts[o],u=this.offsets[o];l<u;l++)d=this.weights[l],c+=d;return c},s.prototype.expensiveMove=function(o,l){var u=this.computeNodeInDegree(o),d=this.computeNodeOutDegree(o);this.move(o,u,d,l)},s.prototype.zoomOut=function(){var o=new Array(this.C-this.U),l={},u=this.nodes.length,d=0,c=0,h,g,v,_,m,f,b,y,p,x,T,w,A;for(h=0,v=this.C;h<v;h++)f=this.belongings[h],f in l||(l[f]=d,o[d]={inAdj:{},outAdj:{},totalInWeights:this.totalInWeights[f],totalOutWeights:this.totalOutWeights[f],internalWeights:0},d++),this.belongings[h]=l[f];var C,R;if(this.keepDendrogram){for(C=this.dendrogram[this.level],R=new(r.getPointerArray(d))(u),h=0;h<u;h++)R[h]=this.belongings[C[h]];this.dendrogram.push(R)}else for(h=0;h<u;h++)this.mapping[h]=this.belongings[this.mapping[h]];for(h=0,v=this.C;h<v;h++)for(f=this.belongings[h],p=this.offsets[h],y=o[f],w=y.inAdj,A=y.outAdj,y.internalWeights+=this.loops[h],g=this.starts[h],_=this.starts[h+1];g<_;g++){if(m=this.neighborhood[g],b=this.belongings[m],x=g<p,T=x?A:w,f===b){x&&(y.internalWeights+=this.weights[g]);continue}b in T||(T[b]=0),T[b]+=this.weights[g]}for(this.C=d,m=0,f=0;f<d;f++){y=o[f],w=y.inAdj,A=y.outAdj,f=+f,this.totalInWeights[f]=y.totalInWeights,this.totalOutWeights[f]=y.totalOutWeights,this.loops[f]=y.internalWeights,this.counts[f]=1,this.starts[f]=m,this.belongings[f]=f;for(b in A)this.neighborhood[m]=+b,this.weights[m]=A[b],c++,m++;this.offsets[f]=m;for(b in w)this.neighborhood[m]=+b,this.weights[m]=w[b],c++,m++}return this.starts[d]=c,this.E=c,this.U=0,this.level++,l},s.prototype.modularity=function(){var o,l,u,d,c,h=0,g=this.M,v=new Float64Array(this.C);for(u=0;u<this.C;u++)for(o=this.belongings[u],v[o]+=this.loops[u],d=this.starts[u],c=this.offsets[u];d<c;d++)l=this.belongings[this.neighborhood[d]],o===l&&(v[o]+=this.weights[d]);for(u=0;u<this.C;u++)h+=v[u]/g-this.totalInWeights[u]*this.totalOutWeights[u]/Math.pow(g,2)*this.resolution;return h},s.prototype.delta=function(o,l,u,d,c){var h=this.M,g=this.totalInWeights[c],v=this.totalOutWeights[c],_=this.loops[o];return l+=_,u+=_,d/h-(u*g+l*v)*this.resolution/(h*h)},s.prototype.deltaWithOwnCommunity=function(o,l,u,d,c){var h=this.M,g=this.totalInWeights[c],v=this.totalOutWeights[c],_=this.loops[o];return l+=_,u+=_,d/h-(u*(g-l)+l*(v-u))*this.resolution/(h*h)},s.prototype.collect=i.prototype.collect,s.prototype.assign=i.prototype.assign,s.prototype[e]=function(){var o={};Object.defineProperty(o,"constructor",{value:s,enumerable:!1}),o.C=this.C,o.M=this.M,o.E=this.E,o.U=this.U,o.resolution=this.resolution,o.level=this.level,o.nodes=this.nodes,o.starts=this.starts.slice(0,o.C+1);var l=["neighborhood","weights"],u=["counts","offsets","loops","belongings","totalInWeights","totalOutWeights"],d=this;return l.forEach(function(c){o[c]=d[c].slice(0,o.E)}),u.forEach(function(c){o[c]=d[c].slice(0,o.C)}),o.unused=this.unused.slice(0,this.U),this.keepDendrogram?o.dendrogram=this.dendrogram:o.mapping=this.mapping,o},fn.UndirectedLouvainIndex=i,fn.DirectedLouvainIndex=s,fn}var ir,Pa;function zl(){if(Pa)return ir;Pa=1;var r=ro(),n=zn(),t=Pl(),e=Il(),a=Fl(),i=Nl().createRandomIndex,s=Gl(),o=s.UndirectedLouvainIndex,l=s.DirectedLouvainIndex,u={nodeCommunityAttribute:"community",getEdgeWeight:"weight",fastLocalMoves:!0,randomWalk:!0,resolution:1,rng:Math.random};function d(f,b,y){var p=f.get(b);typeof p>"u"&&(p=0),p+=y,f.set(b,p)}var c=1e-10;function h(f,b,y,p,x){return Math.abs(p-x)<c?f===b?!1:y>f:p>x}function g(f,b,y){var p=new o(b,{getEdgeWeight:y.getEdgeWeight,keepDendrogram:f,resolution:y.resolution}),x=i(y.rng),T=!0,w=!0,A,C,R=new e(Float64Array,p.C),G,D,S,z,M,P,E,I,F,B,V,H,N,q,X,se,le=0,Ae=0,ve=[],re,Z;for(y.fastLocalMoves&&(G=new a(p.C));T;){if(B=p.C,T=!1,w=!0,y.fastLocalMoves){for(Z=0,P=y.randomWalk?x(B):0,E=0;E<B;E++,P++)I=P%B,G.enqueue(I);for(;G.size!==0;){for(I=G.dequeue(),Ae++,V=0,R.clear(),A=p.belongings[I],D=p.starts[I],S=p.starts[I+1];D<S;D++)F=p.neighborhood[D],z=p.weights[D],C=p.belongings[F],V+=z,d(R,C,z);for(q=p.fastDeltaWithOwnCommunity(I,V,R.get(A)||0,A),N=A,M=0;M<R.size;M++)C=R.dense[M],C!==A&&(H=R.vals[M],le++,se=p.fastDelta(I,V,H,C),X=h(N,A,C,se,q),X&&(q=se,N=C));if(q<0){if(N=p.isolate(I,V),N===A)continue}else{if(N===A)continue;p.move(I,V,N)}for(T=!0,Z++,D=p.starts[I],S=p.starts[I+1];D<S;D++)F=p.neighborhood[D],C=p.belongings[F],C!==N&&G.enqueue(F)}ve.push(Z)}else for(re=[],ve.push(re);w;){for(w=!1,Z=0,P=y.randomWalk?x(B):0,E=0;E<B;E++,P++){for(I=P%B,Ae++,V=0,R.clear(),A=p.belongings[I],D=p.starts[I],S=p.starts[I+1];D<S;D++)F=p.neighborhood[D],z=p.weights[D],C=p.belongings[F],V+=z,d(R,C,z);for(q=p.fastDeltaWithOwnCommunity(I,V,R.get(A)||0,A),N=A,M=0;M<R.size;M++)C=R.dense[M],C!==A&&(H=R.vals[M],le++,se=p.fastDelta(I,V,H,C),X=h(N,A,C,se,q),X&&(q=se,N=C));if(q<0){if(N=p.isolate(I,V),N===A)continue}else{if(N===A)continue;p.move(I,V,N)}w=!0,Z++}re.push(Z),T=w||T}T&&p.zoomOut()}var te={index:p,deltaComputations:le,nodesVisited:Ae,moves:ve};return te}function v(f,b,y){var p=new l(b,{getEdgeWeight:y.getEdgeWeight,keepDendrogram:f,resolution:y.resolution}),x=i(y.rng),T=!0,w=!0,A,C,R=new e(Float64Array,p.C),G,D,S,z,M,P,E,I,F,B,V,H,N,q,X,se,le,Ae,ve,re=0,Z=0,te=[],ue,J;for(y.fastLocalMoves&&(G=new a(p.C));T;){if(H=p.C,T=!1,w=!0,y.fastLocalMoves){for(J=0,I=y.randomWalk?x(H):0,F=0;F<H;F++,I++)B=I%H,G.enqueue(B);for(;G.size!==0;){for(B=G.dequeue(),Z++,N=0,q=0,R.clear(),A=p.belongings[B],D=p.starts[B],S=p.starts[B+1],z=p.offsets[B];D<S;D++)M=D<z,V=p.neighborhood[D],P=p.weights[D],C=p.belongings[V],M?q+=P:N+=P,d(R,C,P);for(le=p.deltaWithOwnCommunity(B,N,q,R.get(A)||0,A),se=A,E=0;E<R.size;E++)C=R.dense[E],C!==A&&(X=R.vals[E],re++,ve=p.delta(B,N,q,X,C),Ae=h(se,A,C,ve,le),Ae&&(le=ve,se=C));if(le<0){if(se=p.isolate(B,N,q),se===A)continue}else{if(se===A)continue;p.move(B,N,q,se)}for(T=!0,J++,D=p.starts[B],S=p.starts[B+1];D<S;D++)V=p.neighborhood[D],C=p.belongings[V],C!==se&&G.enqueue(V)}te.push(J)}else for(ue=[],te.push(ue);w;){for(w=!1,J=0,I=y.randomWalk?x(H):0,F=0;F<H;F++,I++){for(B=I%H,Z++,N=0,q=0,R.clear(),A=p.belongings[B],D=p.starts[B],S=p.starts[B+1],z=p.offsets[B];D<S;D++)M=D<z,V=p.neighborhood[D],P=p.weights[D],C=p.belongings[V],M?q+=P:N+=P,d(R,C,P);for(le=p.deltaWithOwnCommunity(B,N,q,R.get(A)||0,A),se=A,E=0;E<R.size;E++)C=R.dense[E],C!==A&&(X=R.vals[E],re++,ve=p.delta(B,N,q,X,C),Ae=h(se,A,C,ve,le),Ae&&(le=ve,se=C));if(le<0){if(se=p.isolate(B,N,q),se===A)continue}else{if(se===A)continue;p.move(B,N,q,se)}w=!0,J++}ue.push(J),T=w||T}T&&p.zoomOut()}var j={index:p,deltaComputations:re,nodesVisited:Z,moves:te};return j}function _(f,b,y,p){if(!n(y))throw new Error("graphology-communities-louvain: the given graph is not a valid graphology instance.");var x=t(y);if(x==="mixed")throw new Error("graphology-communities-louvain: cannot run the algorithm on a true mixed graph.");p=r(p,u);var T=0;if(y.size===0){if(f){y.forEachNode(function(D){y.setNodeAttribute(D,p.nodeCommunityAttribute,T++)});return}var w={};return y.forEachNode(function(D){w[D]=T++}),b?{communities:w,count:y.order,deltaComputations:0,dendrogram:null,level:0,modularity:NaN,moves:null,nodesVisited:0,resolution:p.resolution}:w}var A=x==="undirected"?g:v,C=A(b,y,p),R=C.index;if(!b){if(f){R.assign(p.nodeCommunityAttribute);return}return R.collect()}var G={count:R.C,deltaComputations:C.deltaComputations,dendrogram:R.dendrogram,level:R.level,modularity:R.modularity(),moves:C.moves,nodesVisited:C.nodesVisited,resolution:p.resolution};return f?(R.assign(p.nodeCommunityAttribute),G):(G.communities=R.collect(),G)}var m=_.bind(null,!1,!1);return m.assign=_.bind(null,!0,!1),m.detailed=_.bind(null,!1,!0),m.defaults=u,ir=m,ir}var Ml=zl();const Wl=Wr(Ml);var or,Ia;function Bl(){if(Ia)return or;Ia=1;var r=0,n=1,t=2,e=3,a=4,i=5,s=6,o=7,l=8,u=9,d=0,c=1,h=2,g=0,v=1,_=2,m=3,f=4,b=5,y=6,p=7,x=8,T=3,w=10,A=3,C=9,R=10;return or=function(D,S,z){var M,P,E,I,F,B,V,H,N,q,X=S.length,se=z.length,le=D.adjustSizes,Ae=D.barnesHutTheta*D.barnesHutTheta,ve,re,Z,te,ue,J,j,W=[];for(E=0;E<X;E+=w)S[E+a]=S[E+t],S[E+i]=S[E+e],S[E+t]=0,S[E+e]=0;if(D.outboundAttractionDistribution){for(ve=0,E=0;E<X;E+=w)ve+=S[E+s];ve/=X/w}if(D.barnesHutOptimize){var ge=1/0,Te=-1/0,_e=1/0,fe=-1/0,be,we,Ye;for(E=0;E<X;E+=w)ge=Math.min(ge,S[E+r]),Te=Math.max(Te,S[E+r]),_e=Math.min(_e,S[E+n]),fe=Math.max(fe,S[E+n]);var de=Te-ge,Se=fe-_e;for(de>Se?(_e-=(de-Se)/2,fe=_e+de):(ge-=(Se-de)/2,Te=ge+Se),W[0+g]=-1,W[0+v]=(ge+Te)/2,W[0+_]=(_e+fe)/2,W[0+m]=Math.max(Te-ge,fe-_e),W[0+f]=-1,W[0+b]=-1,W[0+y]=0,W[0+p]=0,W[0+x]=0,M=1,E=0;E<X;E+=w)for(P=0,Ye=T;;)if(W[P+b]>=0){S[E+r]<W[P+v]?S[E+n]<W[P+_]?be=W[P+b]:be=W[P+b]+C:S[E+n]<W[P+_]?be=W[P+b]+C*2:be=W[P+b]+C*3,W[P+p]=(W[P+p]*W[P+y]+S[E+r]*S[E+s])/(W[P+y]+S[E+s]),W[P+x]=(W[P+x]*W[P+y]+S[E+n]*S[E+s])/(W[P+y]+S[E+s]),W[P+y]+=S[E+s],P=be;continue}else if(W[P+g]<0){W[P+g]=E;break}else{if(W[P+b]=M*C,H=W[P+m]/2,N=W[P+b],W[N+g]=-1,W[N+v]=W[P+v]-H,W[N+_]=W[P+_]-H,W[N+m]=H,W[N+f]=N+C,W[N+b]=-1,W[N+y]=0,W[N+p]=0,W[N+x]=0,N+=C,W[N+g]=-1,W[N+v]=W[P+v]-H,W[N+_]=W[P+_]+H,W[N+m]=H,W[N+f]=N+C,W[N+b]=-1,W[N+y]=0,W[N+p]=0,W[N+x]=0,N+=C,W[N+g]=-1,W[N+v]=W[P+v]+H,W[N+_]=W[P+_]-H,W[N+m]=H,W[N+f]=N+C,W[N+b]=-1,W[N+y]=0,W[N+p]=0,W[N+x]=0,N+=C,W[N+g]=-1,W[N+v]=W[P+v]+H,W[N+_]=W[P+_]+H,W[N+m]=H,W[N+f]=W[P+f],W[N+b]=-1,W[N+y]=0,W[N+p]=0,W[N+x]=0,M+=4,S[W[P+g]+r]<W[P+v]?S[W[P+g]+n]<W[P+_]?be=W[P+b]:be=W[P+b]+C:S[W[P+g]+n]<W[P+_]?be=W[P+b]+C*2:be=W[P+b]+C*3,W[P+y]=S[W[P+g]+s],W[P+p]=S[W[P+g]+r],W[P+x]=S[W[P+g]+n],W[be+g]=W[P+g],W[P+g]=-1,S[E+r]<W[P+v]?S[E+n]<W[P+_]?we=W[P+b]:we=W[P+b]+C:S[E+n]<W[P+_]?we=W[P+b]+C*2:we=W[P+b]+C*3,be===we)if(Ye--){P=be;continue}else{Ye=T;break}W[we+g]=E;break}}if(D.barnesHutOptimize)for(re=D.scalingRatio,E=0;E<X;E+=w)for(P=0;;)if(W[P+b]>=0)if(J=Math.pow(S[E+r]-W[P+p],2)+Math.pow(S[E+n]-W[P+x],2),q=W[P+m],4*q*q/J<Ae){if(Z=S[E+r]-W[P+p],te=S[E+n]-W[P+x],le===!0?J>0?(j=re*S[E+s]*W[P+y]/J,S[E+t]+=Z*j,S[E+e]+=te*j):J<0&&(j=-re*S[E+s]*W[P+y]/Math.sqrt(J),S[E+t]+=Z*j,S[E+e]+=te*j):J>0&&(j=re*S[E+s]*W[P+y]/J,S[E+t]+=Z*j,S[E+e]+=te*j),P=W[P+f],P<0)break;continue}else{P=W[P+b];continue}else{if(B=W[P+g],B>=0&&B!==E&&(Z=S[E+r]-S[B+r],te=S[E+n]-S[B+n],J=Z*Z+te*te,le===!0?J>0?(j=re*S[E+s]*S[B+s]/J,S[E+t]+=Z*j,S[E+e]+=te*j):J<0&&(j=-re*S[E+s]*S[B+s]/Math.sqrt(J),S[E+t]+=Z*j,S[E+e]+=te*j):J>0&&(j=re*S[E+s]*S[B+s]/J,S[E+t]+=Z*j,S[E+e]+=te*j)),P=W[P+f],P<0)break;continue}else for(re=D.scalingRatio,I=0;I<X;I+=w)for(F=0;F<I;F+=w)Z=S[I+r]-S[F+r],te=S[I+n]-S[F+n],le===!0?(J=Math.sqrt(Z*Z+te*te)-S[I+l]-S[F+l],J>0?(j=re*S[I+s]*S[F+s]/J/J,S[I+t]+=Z*j,S[I+e]+=te*j,S[F+t]-=Z*j,S[F+e]-=te*j):J<0&&(j=100*re*S[I+s]*S[F+s],S[I+t]+=Z*j,S[I+e]+=te*j,S[F+t]-=Z*j,S[F+e]-=te*j)):(J=Math.sqrt(Z*Z+te*te),J>0&&(j=re*S[I+s]*S[F+s]/J/J,S[I+t]+=Z*j,S[I+e]+=te*j,S[F+t]-=Z*j,S[F+e]-=te*j));for(N=D.gravity/D.scalingRatio,re=D.scalingRatio,E=0;E<X;E+=w)j=0,Z=S[E+r],te=S[E+n],J=Math.sqrt(Math.pow(Z,2)+Math.pow(te,2)),D.strongGravityMode?J>0&&(j=re*S[E+s]*N):J>0&&(j=re*S[E+s]*N/J),S[E+t]-=Z*j,S[E+e]-=te*j;for(re=1*(D.outboundAttractionDistribution?ve:1),V=0;V<se;V+=A)I=z[V+d],F=z[V+c],H=z[V+h],ue=Math.pow(H,D.edgeWeightInfluence),Z=S[I+r]-S[F+r],te=S[I+n]-S[F+n],le===!0?(J=Math.sqrt(Z*Z+te*te)-S[I+l]-S[F+l],D.linLogMode?D.outboundAttractionDistribution?J>0&&(j=-re*ue*Math.log(1+J)/J/S[I+s]):J>0&&(j=-re*ue*Math.log(1+J)/J):D.outboundAttractionDistribution?J>0&&(j=-re*ue/S[I+s]):J>0&&(j=-re*ue)):(J=Math.sqrt(Math.pow(Z,2)+Math.pow(te,2)),D.linLogMode?D.outboundAttractionDistribution?J>0&&(j=-re*ue*Math.log(1+J)/J/S[I+s]):J>0&&(j=-re*ue*Math.log(1+J)/J):D.outboundAttractionDistribution?(J=1,j=-re*ue/S[I+s]):(J=1,j=-re*ue)),J>0&&(S[I+t]+=Z*j,S[I+e]+=te*j,S[F+t]-=Z*j,S[F+e]-=te*j);var U,ee,ce,he,me,pe;if(le===!0)for(E=0;E<X;E+=w)S[E+u]!==1&&(U=Math.sqrt(Math.pow(S[E+t],2)+Math.pow(S[E+e],2)),U>R&&(S[E+t]=S[E+t]*R/U,S[E+e]=S[E+e]*R/U),ee=S[E+s]*Math.sqrt((S[E+a]-S[E+t])*(S[E+a]-S[E+t])+(S[E+i]-S[E+e])*(S[E+i]-S[E+e])),ce=Math.sqrt((S[E+a]+S[E+t])*(S[E+a]+S[E+t])+(S[E+i]+S[E+e])*(S[E+i]+S[E+e]))/2,he=.1*Math.log(1+ce)/(1+Math.sqrt(ee)),me=S[E+r]+S[E+t]*(he/D.slowDown),S[E+r]=me,pe=S[E+n]+S[E+e]*(he/D.slowDown),S[E+n]=pe);else for(E=0;E<X;E+=w)S[E+u]!==1&&(ee=S[E+s]*Math.sqrt((S[E+a]-S[E+t])*(S[E+a]-S[E+t])+(S[E+i]-S[E+e])*(S[E+i]-S[E+e])),ce=Math.sqrt((S[E+a]+S[E+t])*(S[E+a]+S[E+t])+(S[E+i]+S[E+e])*(S[E+i]+S[E+e]))/2,he=S[E+o]*Math.log(1+ce)/(1+Math.sqrt(ee)),S[E+o]=Math.min(1,Math.sqrt(he*(Math.pow(S[E+t],2)+Math.pow(S[E+e],2))/(1+Math.sqrt(ee)))),me=S[E+r]+S[E+t]*(he/D.slowDown),S[E+r]=me,pe=S[E+n]+S[E+e]*(he/D.slowDown),S[E+n]=pe);return{}},or}var nt={},Fa;function Ol(){if(Fa)return nt;Fa=1;var r=10,n=3;return nt.assign=function(t){t=t||{};var e=Array.prototype.slice.call(arguments).slice(1),a,i,s;for(a=0,s=e.length;a<s;a++)if(e[a])for(i in e[a])t[i]=e[a][i];return t},nt.validateSettings=function(t){return"linLogMode"in t&&typeof t.linLogMode!="boolean"?{message:"the `linLogMode` setting should be a boolean."}:"outboundAttractionDistribution"in t&&typeof t.outboundAttractionDistribution!="boolean"?{message:"the `outboundAttractionDistribution` setting should be a boolean."}:"adjustSizes"in t&&typeof t.adjustSizes!="boolean"?{message:"the `adjustSizes` setting should be a boolean."}:"edgeWeightInfluence"in t&&typeof t.edgeWeightInfluence!="number"?{message:"the `edgeWeightInfluence` setting should be a number."}:"scalingRatio"in t&&!(typeof t.scalingRatio=="number"&&t.scalingRatio>=0)?{message:"the `scalingRatio` setting should be a number >= 0."}:"strongGravityMode"in t&&typeof t.strongGravityMode!="boolean"?{message:"the `strongGravityMode` setting should be a boolean."}:"gravity"in t&&!(typeof t.gravity=="number"&&t.gravity>=0)?{message:"the `gravity` setting should be a number >= 0."}:"slowDown"in t&&!(typeof t.slowDown=="number"||t.slowDown>=0)?{message:"the `slowDown` setting should be a number >= 0."}:"barnesHutOptimize"in t&&typeof t.barnesHutOptimize!="boolean"?{message:"the `barnesHutOptimize` setting should be a boolean."}:"barnesHutTheta"in t&&!(typeof t.barnesHutTheta=="number"&&t.barnesHutTheta>=0)?{message:"the `barnesHutTheta` setting should be a number >= 0."}:null},nt.graphToByteArrays=function(t,e){var a=t.order,i=t.size,s={},o,l=new Float32Array(a*r),u=new Float32Array(i*n);return o=0,t.forEachNode(function(d,c){s[d]=o,l[o]=c.x,l[o+1]=c.y,l[o+2]=0,l[o+3]=0,l[o+4]=0,l[o+5]=0,l[o+6]=1,l[o+7]=1,l[o+8]=c.size||1,l[o+9]=c.fixed?1:0,o+=r}),o=0,t.forEachEdge(function(d,c,h,g,v,_,m){var f=s[h],b=s[g],y=e(d,c,h,g,v,_,m);l[f+6]+=y,l[b+6]+=y,u[o]=f,u[o+1]=b,u[o+2]=y,o+=n}),{nodes:l,edges:u}},nt.assignLayoutChanges=function(t,e,a){var i=0;t.updateEachNodeAttributes(function(s,o){return o.x=e[i],o.y=e[i+1],i+=r,a?a(s,o):o})},nt.readGraphPositions=function(t,e){var a=0;t.forEachNode(function(i,s){e[a]=s.x,e[a+1]=s.y,a+=r})},nt.collectLayoutChanges=function(t,e,a){for(var i=t.nodes(),s={},o=0,l=0,u=e.length;o<u;o+=r){if(a){var d=Object.assign({},t.getNodeAttributes(i[l]));d.x=e[o],d.y=e[o+1],d=a(i[l],d),s[i[l]]={x:d.x,y:d.y}}else s[i[l]]={x:e[o],y:e[o+1]};l++}return s},nt.createWorker=function(e){var a=window.URL||window.webkitURL,i=e.toString(),s=a.createObjectURL(new Blob(["("+i+").call(this);"],{type:"text/javascript"})),o=new Worker(s);return a.revokeObjectURL(s),o},nt}var sr,Na;function Ul(){return Na||(Na=1,sr={linLogMode:!1,outboundAttractionDistribution:!1,adjustSizes:!1,edgeWeightInfluence:1,scalingRatio:1,strongGravityMode:!1,gravity:1,slowDown:1,barnesHutOptimize:!1,barnesHutTheta:.5}),sr}var lr,Ga;function jl(){if(Ga)return lr;Ga=1;var r=zn(),n=io().createEdgeWeightGetter,t=Bl(),e=Ol(),a=Ul();function i(l,u,d){if(!r(u))throw new Error("graphology-layout-forceatlas2: the given graph is not a valid graphology instance.");typeof d=="number"&&(d={iterations:d});var c=d.iterations;if(typeof c!="number")throw new Error("graphology-layout-forceatlas2: invalid number of iterations.");if(c<=0)throw new Error("graphology-layout-forceatlas2: you should provide a positive number of iterations.");var h=n("getEdgeWeight"in d?d.getEdgeWeight:"weight").fromEntry,g=typeof d.outputReducer=="function"?d.outputReducer:null,v=e.assign({},a,d.settings),_=e.validateSettings(v);if(_)throw new Error("graphology-layout-forceatlas2: "+_.message);var m=e.graphToByteArrays(u,h),f;for(f=0;f<c;f++)t(v,m.nodes,m.edges);if(l){e.assignLayoutChanges(u,m.nodes,g);return}return e.collectLayoutChanges(u,m.nodes)}function s(l){var u=typeof l=="number"?l:l.order;return{barnesHutOptimize:u>2e3,strongGravityMode:!0,gravity:.05,scalingRatio:10,slowDown:1+Math.log(u)}}var o=i.bind(null,!1);return o.assign=i.bind(null,!0),o.inferSettings=s,lr=o,lr}var Hl=jl();const $l=Wr(Hl);function xr(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function Vr(r,n){if(r){if(typeof r=="string")return xr(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?xr(r,n):void 0}}function Vl(r){if(Array.isArray(r))return r}function ql(r,n){var t=r==null?null:typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(t!=null){var e,a,i,s,o=[],l=!0,u=!1;try{if(i=(t=t.call(r)).next,n===0){if(Object(t)!==t)return;l=!1}else for(;!(l=(e=i.call(t)).done)&&(o.push(e.value),o.length!==n);l=!0);}catch(d){u=!0,a=d}finally{try{if(!l&&t.return!=null&&(s=t.return(),Object(s)!==s))return}finally{if(u)throw a}}return o}}function Xl(){throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function De(r,n){return Vl(r)||ql(r,n)||Vr(r,n)||Xl()}function $(r,n){var t=typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(!t){if(Array.isArray(r)||(t=Vr(r))||n){t&&(r=t);var e=0,a=function(){};return{s:a,n:function(){return e>=r.length?{done:!0}:{done:!1,value:r[e++]}},e:function(l){throw l},f:a}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var i,s=!0,o=!1;return{s:function(){t=t.call(r)},n:function(){var l=t.next();return s=l.done,l},e:function(l){o=!0,i=l},f:function(){try{s||t.return==null||t.return()}finally{if(o)throw i}}}}function qe(){return Float32Array.of(1,0,0,0,1,0,0,0,1)}function gn(r,n,t){return r[0]=n,r[4]=typeof t=="number"?t:n,r}function za(r,n){var t=Math.sin(n),e=Math.cos(n);return r[0]=e,r[1]=t,r[3]=-t,r[4]=e,r}function Ma(r,n,t){return r[6]=n,r[7]=t,r}function ot(r,n){var t=r[0],e=r[1],a=r[2],i=r[3],s=r[4],o=r[5],l=r[6],u=r[7],d=r[8],c=n[0],h=n[1],g=n[2],v=n[3],_=n[4],m=n[5],f=n[6],b=n[7],y=n[8];return r[0]=c*t+h*i+g*l,r[1]=c*e+h*s+g*u,r[2]=c*a+h*o+g*d,r[3]=v*t+_*i+m*l,r[4]=v*e+_*s+m*u,r[5]=v*a+_*o+m*d,r[6]=f*t+b*i+y*l,r[7]=f*e+b*s+y*u,r[8]=f*a+b*o+y*d,r}function oo(r,n){var t=Math.cos(n),e=Math.sin(n);return{x:t*r.x+e*r.y,y:-e*r.x+t*r.y}}function an(r,n){var t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:1,e=r[0],a=r[1],i=r[3],s=r[4],o=r[6],l=r[7],u=n.x,d=n.y;return{x:u*e+d*i+o*t,y:u*a+d*s+l*t}}function Yl(r,n){var t=r.height/r.width,e=n.height/n.width;return t<1&&e>1||t>1&&e<1?1:Math.min(Math.max(e,1/e),Math.max(1/t,t))}function vt(r,n,t,e,a){var i=r.angle,s=r.ratio,o=r.x,l=r.y,u=n.width,d=n.height,c=qe(),h=Math.min(u,d)-2*e,g=Yl(n,t);return a?(ot(c,Ma(qe(),o,l)),ot(c,gn(qe(),s)),ot(c,za(qe(),i)),ot(c,gn(qe(),u/h/2/g,d/h/2/g))):(ot(c,gn(qe(),2*(h/u)*g,2*(h/d)*g)),ot(c,za(qe(),-i)),ot(c,gn(qe(),1/s)),ot(c,Ma(qe(),-o,-l))),c}function Kl(r,n,t){var e=an(r,{x:Math.cos(n.angle),y:Math.sin(n.angle)},0),a=e.x,i=e.y;return 1/Math.sqrt(Math.pow(a,2)+Math.pow(i,2))/t.width}function so(r,n,t,e,a){var i=Math.floor(n/a*e),s=Math.floor(r.drawingBufferHeight/a-t/a*e);return[i,s]}var Qt={black:"#000000",silver:"#C0C0C0",gray:"#808080",grey:"#808080",white:"#FFFFFF",maroon:"#800000",red:"#FF0000",purple:"#800080",fuchsia:"#FF00FF",green:"#008000",lime:"#00FF00",olive:"#808000",yellow:"#FFFF00",navy:"#000080",blue:"#0000FF",teal:"#008080",aqua:"#00FFFF",darkblue:"#00008B",mediumblue:"#0000CD",darkgreen:"#006400",darkcyan:"#008B8B",deepskyblue:"#00BFFF",darkturquoise:"#00CED1",mediumspringgreen:"#00FA9A",springgreen:"#00FF7F",cyan:"#00FFFF",midnightblue:"#191970",dodgerblue:"#1E90FF",lightseagreen:"#20B2AA",forestgreen:"#228B22",seagreen:"#2E8B57",darkslategray:"#2F4F4F",darkslategrey:"#2F4F4F",limegreen:"#32CD32",mediumseagreen:"#3CB371",turquoise:"#40E0D0",royalblue:"#4169E1",steelblue:"#4682B4",darkslateblue:"#483D8B",mediumturquoise:"#48D1CC",indigo:"#4B0082",darkolivegreen:"#556B2F",cadetblue:"#5F9EA0",cornflowerblue:"#6495ED",rebeccapurple:"#663399",mediumaquamarine:"#66CDAA",dimgray:"#696969",dimgrey:"#696969",slateblue:"#6A5ACD",olivedrab:"#6B8E23",slategray:"#708090",slategrey:"#708090",lightslategray:"#778899",lightslategrey:"#778899",mediumslateblue:"#7B68EE",lawngreen:"#7CFC00",chartreuse:"#7FFF00",aquamarine:"#7FFFD4",skyblue:"#87CEEB",lightskyblue:"#87CEFA",blueviolet:"#8A2BE2",darkred:"#8B0000",darkmagenta:"#8B008B",saddlebrown:"#8B4513",darkseagreen:"#8FBC8F",lightgreen:"#90EE90",mediumpurple:"#9370DB",darkviolet:"#9400D3",palegreen:"#98FB98",darkorchid:"#9932CC",yellowgreen:"#9ACD32",sienna:"#A0522D",brown:"#A52A2A",darkgray:"#A9A9A9",darkgrey:"#A9A9A9",lightblue:"#ADD8E6",greenyellow:"#ADFF2F",paleturquoise:"#AFEEEE",lightsteelblue:"#B0C4DE",powderblue:"#B0E0E6",firebrick:"#B22222",darkgoldenrod:"#B8860B",mediumorchid:"#BA55D3",rosybrown:"#BC8F8F",darkkhaki:"#BDB76B",mediumvioletred:"#C71585",indianred:"#CD5C5C",peru:"#CD853F",chocolate:"#D2691E",tan:"#D2B48C",lightgray:"#D3D3D3",lightgrey:"#D3D3D3",thistle:"#D8BFD8",orchid:"#DA70D6",goldenrod:"#DAA520",palevioletred:"#DB7093",crimson:"#DC143C",gainsboro:"#DCDCDC",plum:"#DDA0DD",burlywood:"#DEB887",lightcyan:"#E0FFFF",lavender:"#E6E6FA",darksalmon:"#E9967A",violet:"#EE82EE",palegoldenrod:"#EEE8AA",lightcoral:"#F08080",khaki:"#F0E68C",aliceblue:"#F0F8FF",honeydew:"#F0FFF0",azure:"#F0FFFF",sandybrown:"#F4A460",wheat:"#F5DEB3",beige:"#F5F5DC",whitesmoke:"#F5F5F5",mintcream:"#F5FFFA",ghostwhite:"#F8F8FF",salmon:"#FA8072",antiquewhite:"#FAEBD7",linen:"#FAF0E6",lightgoldenrodyellow:"#FAFAD2",oldlace:"#FDF5E6",magenta:"#FF00FF",deeppink:"#FF1493",orangered:"#FF4500",tomato:"#FF6347",hotpink:"#FF69B4",coral:"#FF7F50",darkorange:"#FF8C00",lightsalmon:"#FFA07A",orange:"#FFA500",lightpink:"#FFB6C1",pink:"#FFC0CB",gold:"#FFD700",peachpuff:"#FFDAB9",navajowhite:"#FFDEAD",moccasin:"#FFE4B5",bisque:"#FFE4C4",mistyrose:"#FFE4E1",blanchedalmond:"#FFEBCD",papayawhip:"#FFEFD5",lavenderblush:"#FFF0F5",seashell:"#FFF5EE",cornsilk:"#FFF8DC",lemonchiffon:"#FFFACD",floralwhite:"#FFFAF0",snow:"#FFFAFA",lightyellow:"#FFFFE0",ivory:"#FFFFF0"},lo=new Int8Array(4),En=new Int32Array(lo.buffer,0,1),uo=new Float32Array(lo.buffer,0,1),Zl=/^\s*rgba?\s*\(/,Ql=/^\s*rgba?\s*\(\s*([0-9]*)\s*,\s*([0-9]*)\s*,\s*([0-9]*)(?:\s*,\s*(.*)?)?\)\s*$/;function Mn(r){var n=0,t=0,e=0,a=1,i=r.toLowerCase();if(i==="transparent")return{r:0,g:0,b:0,a:0};if(i in Qt)return Mn(Qt[i]);if(r[0]==="#")r.length===4?(n=parseInt(r.charAt(1)+r.charAt(1),16),t=parseInt(r.charAt(2)+r.charAt(2),16),e=parseInt(r.charAt(3)+r.charAt(3),16)):(n=parseInt(r.charAt(1)+r.charAt(2),16),t=parseInt(r.charAt(3)+r.charAt(4),16),e=parseInt(r.charAt(5)+r.charAt(6),16)),r.length===9&&(a=parseInt(r.charAt(7)+r.charAt(8),16)/255);else if(Zl.test(r)){var s=r.match(Ql);s&&(n=+s[1],t=+s[2],e=+s[3],s[4]&&(a=+s[4]))}return{r:n,g:t,b:e,a}}function Jl(r){var n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:!1,t=Mn(r),e=t.r,a=t.g,i=t.b,s=t.a;return n?[e/255*s,a/255*s,i/255*s,s]:[e/255,a/255,i/255,s]}var Ct={};for(var vn in Qt)Ct[vn]=Je(Qt[vn]),Ct[Qt[vn]]=Ct[vn];function eu(r,n,t,e,a){return En[0]=e<<24|t<<16|n<<8|r,En[0]=En[0]&4278190079,uo[0]}function Je(r){if(r=r.toLowerCase(),typeof Ct[r]<"u")return Ct[r];var n=Mn(r),t=n.r,e=n.g,a=n.b,i=n.a;i=i*255|0;var s=eu(t,e,a,i);return Ct[r]=s,s}function bt(r,n){uo[0]=Je(r);var t=En[0],e=t&255,a=t>>8&255,i=t>>16&255,s=t>>24&255;return[e,a,i,s]}function Pn(r){var n=r>>>8&255,t=r>>>16&255,e=r>>>24&255,a=r&255;return(a<<24|e<<16|t<<8|n)>>>0}function co(r,n,t,e){return(t<<24|n<<16|r<<8|e)>>>0}function tu(r,n,t,e,a,i){var s=so(r,t,e,a,i),o=De(s,2),l=o[0],u=o[1],d=new Uint8Array(4);r.bindFramebuffer(r.FRAMEBUFFER,n),r.readPixels(l,u,1,1,r.RGBA,r.UNSIGNED_BYTE,d);var c=De(d,4),h=c[0],g=c[1],v=c[2],_=c[3];return[h,g,v,_]}function nu(r){var n=Mn(r),t=n.r,e=n.g,a=n.b,i=n.a,s=(t/255).toFixed(6),o=(e/255).toFixed(6),l=(a/255).toFixed(6),u=i.toFixed(6);return"vec4(".concat(s,", ").concat(o,", ").concat(l,", ").concat(u,")")}function ru(r,n){if(typeof r!="object"||!r)return r;var t;if(typeof Symbol<"u"&&(t=r[Symbol.toPrimitive])!==void 0){var e=t.call(r,n);if(typeof e!="object")return e;throw new TypeError("@@toPrimitive must return a primitive value.")}return String(r)}function ho(r){var n=ru(r,"string");return typeof n=="symbol"?n:n+""}function L(r,n,t){return(n=ho(n))in r?Object.defineProperty(r,n,{value:t,enumerable:!0,configurable:!0,writable:!0}):r[n]=t,r}function Wa(r,n){var t=Object.keys(r);if(Object.getOwnPropertySymbols){var e=Object.getOwnPropertySymbols(r);n&&(e=e.filter(function(a){return Object.getOwnPropertyDescriptor(r,a).enumerable})),t.push.apply(t,e)}return t}function K(r){for(var n=1;n<arguments.length;n++){var t=arguments[n]!=null?arguments[n]:{};n%2?Wa(Object(t),!0).forEach(function(e){L(r,e,t[e])}):Object.getOwnPropertyDescriptors?Object.defineProperties(r,Object.getOwnPropertyDescriptors(t)):Wa(Object(t)).forEach(function(e){Object.defineProperty(r,e,Object.getOwnPropertyDescriptor(t,e))})}return r}function ye(r,n){if(!(r instanceof n))throw new TypeError("Cannot call a class as a function")}function Ba(r,n){for(var t=0;t<n.length;t++){var e=n[t];e.enumerable=e.enumerable||!1,e.configurable=!0,"value"in e&&(e.writable=!0),Object.defineProperty(r,ho(e.key),e)}}function xe(r,n,t){return n&&Ba(r.prototype,n),t&&Ba(r,t),Object.defineProperty(r,"prototype",{writable:!1}),r}function kt(r){return kt=Object.setPrototypeOf?Object.getPrototypeOf.bind():function(n){return n.__proto__||Object.getPrototypeOf(n)},kt(r)}function fo(){try{var r=!Boolean.prototype.valueOf.call(Reflect.construct(Boolean,[],function(){}))}catch{}return(fo=function(){return!!r})()}function au(r){if(r===void 0)throw new ReferenceError("this hasn't been initialised - super() hasn't been called");return r}function iu(r,n){if(n&&(typeof n=="object"||typeof n=="function"))return n;if(n!==void 0)throw new TypeError("Derived constructors may only return object or undefined");return au(r)}function Fe(r,n,t){return n=kt(n),iu(r,fo()?Reflect.construct(n,t||[],kt(r).constructor):n.apply(r,t))}function _r(r,n){return _r=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(t,e){return t.__proto__=e,t},_r(r,n)}function Ne(r,n){if(typeof n!="function"&&n!==null)throw new TypeError("Super expression must either be null or a function");r.prototype=Object.create(n&&n.prototype,{constructor:{value:r,writable:!0,configurable:!0}}),Object.defineProperty(r,"prototype",{writable:!1}),n&&_r(r,n)}function ou(r){if(Array.isArray(r))return xr(r)}function su(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function lu(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function oe(r){return ou(r)||su(r)||Vr(r)||lu()}function Ee(r){"@babel/helpers - typeof";return Ee=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(n){return typeof n}:function(n){return n&&typeof Symbol=="function"&&n.constructor===Symbol&&n!==Symbol.prototype?"symbol":typeof n},Ee(r)}function lt(r){return Ee(r)==="object"&&r!==null&&"attribute"in r}function uu(){var r=`
float sdf_circle(vec2 uv, float size) {
  return length(uv) - size;
}
`;return{name:"circle",glsl:r,uniforms:[]}}function go(r){var n,t=WebGL2RenderingContext,e=t.UNSIGNED_BYTE,a=(n=void 0)!==null&&n!==void 0?n:{attribute:"color"};if(!lt(a)){var i=a,s=`
vec4 layer_fill() {
  return `.concat(nu(i),`;
}
`);return{name:"fill",uniforms:[],attributes:[],glsl:s}}var o=a.attribute,l=`
vec4 layer_fill(vec4 v_fillColor) {
  return v_fillColor;
}
`;return{name:"fill",uniforms:[],attributes:[{name:"fillColor",size:4,type:e,normalized:!0,source:o}],glsl:l}}function zt(r){{var n=`
// Plain solid color layer
vec4 layer_plain(EdgeContext ctx) {
  return v_color;
}
`;return{name:"plain",glsl:n,uniforms:[],attributes:[]}}}function vo(){var r=`
// Position at parameter t ∈ [0, 1]
vec2 path_straight_position(float t, vec2 source, vec2 target) {
  return mix(source, target, t);
}

// Total length of the path (analytical - more efficient than sampling)
float path_straight_length(vec2 source, vec2 target) {
  return length(target - source);
}
`;return{name:"straight",segments:1,minBodyLengthRatio:0,linearParameterization:!0,glsl:r,uniforms:[],attributes:[]}}function po(r){var n={},t=n.segments,e=t===void 0?32:t,a=`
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
`;return{name:"loop",segments:e,glsl:a,needsNodeSize:!0,uniforms:[],attributes:[{name:"loopRadius",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopAngle",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopSpread",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopFixedOrientation",size:1,type:WebGL2RenderingContext.FLOAT}],variables:{loopRadius:{type:"number",default:4},loopAngle:{type:"number",default:Math.PI/4},loopSpread:{type:"number",default:80*Math.PI/180},loopFixedOrientation:{type:"number",default:0}},spread:{variable:"loopRadius",compute:function(s){return s+4}}}}function du(r){return Ee(r)==="object"&&"glsl"in r&&!("attributes"in r)}function cu(r){return Ee(r)==="object"&&"glsl"in r&&!("attributes"in r)}var Tr={shapes:[uu()],variables:{},layers:[go()],label:{},backdrop:{},labelAttachments:{}},wn={paths:[vo(),po()],extremities:[],variables:{},layers:[zt()],defaultHead:"none",defaultTail:"none",label:{}},Sr=["nodes","topNodes"],Er=["edges","topEdges"],wr=[].concat(Er,Sr),hu={nodes:Tr,edges:wn,depthLayers:oe(wr)},fu=function(n){return n},gu=function(n){return n*n},vu=function(n){return n*(2-n)},pu=function(n){return(n*=2)<1?.5*n*n:-.5*(--n*(n-2)-1)},mu=function(n){return n*n*n},bu=function(n){return--n*n*n+1},yu=function(n){return(n*=2)<1?.5*n*n*n:.5*((n-=2)*n*n+2)},xu=function(n){return n===0?0:Math.pow(2,10*(n-1))},_u=function(n){return n===1?1:1-Math.pow(2,-10*n)},Tu=function(n){return n===0?0:n===1?1:n<.5?Math.pow(2,10*(2*n-1))/2:(2-Math.pow(2,-10*(2*n-1)))/2},Oa={linear:fu,quadraticIn:gu,quadraticOut:vu,quadraticInOut:pu,cubicIn:mu,cubicOut:bu,cubicInOut:yu,exponentialIn:xu,exponentialOut:_u,exponentialInOut:Tu};function mo(r){return r?typeof r=="function"?r:Oa[r]:Oa.linear}function qr(r){return Ee(r)==="object"&&r!==null&&"attribute"in r}function bo(r){return typeof r=="function"}function yo(r){return Ee(r)==="object"&&r!==null&&"when"in r&&typeof r.when=="function"&&"then"in r}function xo(r){return Ee(r)==="object"&&r!==null&&"whenState"in r&&"then"in r}function _o(r){return Ee(r)==="object"&&r!==null&&"whenData"in r&&"then"in r}var Su={isHovered:!1,isLabelHovered:!1,isHidden:!1,isHighlighted:!1,isDragged:!1},Eu={isHovered:!1,isLabelHovered:!1,isHidden:!1,isHighlighted:!1,parallelIndex:0,parallelCount:1},wu={isIdle:!0,isPanning:!1,isZooming:!1,isDragging:!1,hasHovered:!1,hasHighlighted:!1};function Au(r){return K(K({},Su),r)}function Ru(r){return K(K({},Eu),r)}function Ua(r){return K(K({},wu),r)}var To={x:{attribute:"x"},y:{attribute:"y"},size:{whenState:"isHovered",then:{attribute:"size",defaultValue:12},else:{attribute:"size",defaultValue:10}},color:{attribute:"color",defaultValue:"#666"},label:{attribute:"label"},visibility:{whenState:"isHidden",then:"hidden",else:"visible"},labelVisibility:{whenState:"isHovered",then:"visible",else:"auto"},backdropVisibility:{whenState:"isHovered",then:"visible",else:"hidden"},backdropColor:"#ffffff",backdropShadowColor:"rgba(0, 0, 0, 0.5)",backdropShadowBlur:12,backdropPadding:6},So={size:{attribute:"size",defaultValue:1},color:{attribute:"color",defaultValue:"#ccc"},label:{attribute:"label"},visibility:{whenState:"isHidden",then:"hidden",else:"visible"}},ja={nodes:To,edges:So},ur={nodes:K(K({},To),{},{depth:{whenState:"isHovered",then:"topNodes",else:"nodes"}}),edges:K(K({},So),{},{depth:{whenState:["isHighlighted","isHovered"],then:"topEdges",else:"edges"}})};function Du(r){return"min"in r||"max"in r||"minValue"in r||"maxValue"in r||"easing"in r}function Cu(r){return"dict"in r}function Wn(r,n){return typeof r=="string"?n[r]===!0:Array.isArray(r)?r.every(function(t){return n[t]===!0}):Ee(r)==="object"&&r!==null?Object.entries(r).every(function(t){var e=De(t,2),a=e[0],i=e[1];return n[a]===i}):!1}function ku(r,n){var t=n[r.attribute];return t===void 0?r.defaultValue:t}function Lu(r,n,t){var e,a,i,s,o=n[r.attribute];if(o===void 0)return r.defaultValue;var l=Number(o);if(isNaN(l))return r.defaultValue;if(r.min===void 0&&r.max===void 0)return l;var u=(e=r.minValue)!==null&&e!==void 0?e:l,d=(a=r.maxValue)!==null&&a!==void 0?a:l;if(d===u){var c;return(c=r.min)!==null&&c!==void 0?c:l}var h=(l-u)/(d-u);h=Math.max(0,Math.min(1,h));var g=mo(r.easing);h=g(h);var v=(i=r.min)!==null&&i!==void 0?i:0,_=(s=r.max)!==null&&s!==void 0?s:1;return v+h*(_-v)}function Pu(r,n){var t=n[r.attribute];if(t===void 0)return r.defaultValue;var e=String(t);return e in r.dict?r.dict[e]:r.defaultValue}function Iu(r,n,t){return Cu(r)?Pu(r,n):Du(r)?Lu(r,n):ku(r,n)}function Eo(r,n){return typeof r=="string"?!!n[r]:Array.isArray(r)?r.every(function(t){return!!n[t]}):Ee(r)==="object"&&r!==null?Object.entries(r).every(function(t){var e=De(t,2),a=e[0],i=e[1];return n[a]===i}):!1}function An(r,n,t,e,a,i){if(r==null)return i;if(Ee(r)!=="object"&&typeof r!="function")return r;if(yo(r)){var s=r.when(n,t,e,a)?r.then:r.else;return s===void 0?i:An(s,n,t,e,a,i)}if(xo(r)){var o=Wn(r.whenState,t)?r.then:r.else;return o===void 0?i:An(o,n,t,e,a,i)}if(_o(r)){var l=Eo(r.whenData,n)?r.then:r.else;return l===void 0?i:An(l,n,t,e,a,i)}if(bo(r)){var u=r(n,t,e,a);return u??i}if(qr(r)){var d=Iu(r,n);return d??i}return r}function Xe(r){if(r==null)return"static";if(yo(r))return"graph-state";if(xo(r)){var n=Xe(r.then),t=r.else!==void 0?Xe(r.else):"static";return je("item-state",je(n,t))}if(_o(r)){var e=Xe(r.then),a=r.else!==void 0?Xe(r.else):"static";return je(e,a)}return bo(r)?"graph-state":(qr(r),"static")}function je(r,n){return r==="graph-state"||n==="graph-state"?"graph-state":r==="item-state"||n==="item-state"?"item-state":"static"}function Ha(r){if(!r)return{dependency:"static",xAttribute:null,yAttribute:null};var n=Array.isArray(r)?r:[r],t="static",e=null,a=null,i=$(n),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;if("matchData"in o&&"cases"in o)for(var l=o.cases,u=0,d=Object.values(l);u<d.length;u++)for(var c=d[u],h=0,g=Object.values(c);h<g.length;h++){var v=g[h];t=je(t,Xe(v))}else if("matchState"in o&&"cases"in o){t=je(t,"item-state");for(var _=o.cases,m=0,f=Object.values(_);m<f.length;m++)for(var b=f[m],y=0,p=Object.values(b);y<p.length;y++){var x=p[y];t=je(t,Xe(x))}}else if("when"in o&&"then"in o)t="graph-state";else if("whenState"in o){t=je(t,"item-state");var T=o.then;if(T&&Ee(T)==="object")for(var w=0,A=Object.values(T);w<A.length;w++){var C=A[w];t=je(t,Xe(C))}var R=o.else;if(R&&Ee(R)==="object")for(var G=0,D=Object.values(R);G<D.length;G++){var S=D[G];t=je(t,Xe(S))}}else if("whenData"in o){var z=o.then;if(z&&Ee(z)==="object")for(var M=0,P=Object.values(z);M<P.length;M++){var E=P[M];t=je(t,Xe(E))}var I=o.else;if(I&&Ee(I)==="object")for(var F=0,B=Object.values(I);F<B.length;F++){var V=B[F];t=je(t,Xe(V))}}else for(var H=0,N=Object.entries(o);H<N.length;H++){var q=De(N[H],2),X=q[0],se=q[1];if(!Yr.has(X)&&(t=je(t,Xe(se)),(X==="x"||X==="y")&&qr(se))){var le=se.attribute;X==="x"&&!e&&(e=le),X==="y"&&!a&&(a=le)}}}}catch(Ae){i.e(Ae)}finally{i.f()}return{dependency:t,xAttribute:e,yAttribute:a}}var st={size:10,color:"#666",opacity:1,shape:"circle",rotationAlignment:"viewport",labelRotationAlignment:"viewport",visibility:"visible",depth:"nodes",zIndex:0,label:"",labelColor:"#000",labelSize:12,labelFont:"sans-serif",labelVisibility:"auto",labelPosition:"right",labelAngle:0,labelDepth:"nodes",backdropVisibility:"hidden",backdropColor:"transparent",backdropShadowColor:"transparent",backdropShadowBlur:0,backdropPadding:0,backdropBorderColor:"transparent",backdropBorderWidth:0,backdropCornerRadius:0,backdropLabelPadding:-1,backdropArea:"both",labelAttachment:null,labelAttachmentPlacement:"below"},Xr={size:1,color:"#ccc",opacity:1,path:"straight",selfLoopPath:"loop",parallelSpread:.25,tail:"none",head:"none",visibility:"visible",depth:"edges",zIndex:0,label:"",labelColor:"#666",labelVisibility:"auto",labelDepth:"edges"},Yr=new Set(["when","whenState","whenData","then","else"]),$a=Object.keys(st),Fu=Object.values(st),Va=Object.keys(Xr),Nu=Object.values(Xr);function Tt(r,n,t,e,a,i,s){for(var o in n){var l;if(!Yr.has(o)){var u=(l=r[o])!==null&&l!==void 0?l:s[o];r[o]=An(n[o],t,e,a,i,u)}}"depth"in n&&!("labelDepth"in n)&&(r.labelDepth=r.depth)}function wo(r,n,t,e,a,i,s){var o=$(n),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;if("matchData"in u&&"cases"in u){var d,c=String((d=t[u.matchData])!==null&&d!==void 0?d:""),h=u.cases;c in h&&Tt(r,h[c],t,e,a,i,s)}else if("matchState"in u&&"cases"in u){var g,v=String((g=e[u.matchState])!==null&&g!==void 0?g:""),_=u.cases;v in _&&Tt(r,_[v],t,e,a,i,s)}else if("when"in u&&"then"in u){var m=u.when;if(!m(t,e,a,i))continue;Tt(r,u.then,t,e,a,i,s)}else if("whenState"in u&&"then"in u){if(!Wn(u.whenState,e))continue;Tt(r,u.then,t,e,a,i,s)}else if("whenData"in u&&"then"in u){if(!Eo(u.whenData,t))continue;Tt(r,u.then,t,e,a,i,s)}else Tt(r,u,t,e,a,i,s)}}catch(f){o.e(f)}finally{o.f()}}function qa(r,n,t,e,a,i){for(var s=i||{},o=s,l=0,u=$a.length;l<u;l++)o[$a[l]]=Fu[l];if(o.x=void 0,o.y=void 0,o.labelBackgroundColor=void 0,o.labelBackgroundPadding=void 0,o.labelCursor=void 0,!r){var d,c,h,g,v;return o.x=(d=n.x)!==null&&d!==void 0?d:0,o.y=(c=n.y)!==null&&c!==void 0?c:0,s.size=(h=n.size)!==null&&h!==void 0?h:10,s.color=(g=n.color)!==null&&g!==void 0?g:"#666",s.label=(v=n.label)!==null&&v!==void 0?v:"",s}var _=Array.isArray(r)?r:[r];return wo(o,_,n,t,e,a,st),s}function Xa(r,n,t,e,a,i){for(var s=i||{},o=s,l=0,u=Va.length;l<u;l++)o[Va[l]]=Nu[l];if(!r){var d,c,h;return s.size=(d=n.size)!==null&&d!==void 0?d:1,s.color=(c=n.color)!==null&&c!==void 0?c:"#ccc",s.label=(h=n.label)!==null&&h!==void 0?h:"",s}var g=Array.isArray(r)?r:[r];return wo(o,g,n,t,e,a,Xr),typeof o.labelPosition=="number"&&(o.labelPosition=void 0),s}function Gu(r,n,t){var e,a;if(r==null)return t;if(typeof r=="function")return(e=r(n))!==null&&e!==void 0?e:t;if(Ee(r)==="object"&&"when"in r){var i,s=r,o=s.when(n),l=o?s.then:s.else;return l===void 0?t:typeof l=="function"?(i=l(n))!==null&&i!==void 0?i:t:l??t}if(Ee(r)==="object"&&"whenState"in r){var u,d=r,c=Wn(d.whenState,n),h=c?d.then:d.else;return h===void 0?t:typeof h=="function"?(u=h(n))!==null&&u!==void 0?u:t:h??t}return(a=r)!==null&&a!==void 0?a:t}function Ya(r,n){var t={};if(!r)return t;var e=Array.isArray(r)?r:[r],a=$(e),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;if("when"in s&&"then"in s){var o=s.when(n),l=o?s.then:s.else;l&&Ee(l)==="object"&&dr(t,l,n)}else if("whenState"in s&&"then"in s){var u=Wn(s.whenState,n),d=u?s.then:s.else;d&&Ee(d)==="object"&&dr(t,d,n)}else dr(t,s,n)}}catch(c){a.e(c)}finally{a.f()}return t}function dr(r,n,t){for(var e=0,a=Object.entries(n);e<a.length;e++){var i=De(a[e],2),s=i[0],o=i[1];Yr.has(s)||(r[s]=Gu(o,t))}}var Kr=(function(r){function n(){var t;return ye(this,n),t=Fe(this,n),t.rawEmitter=t,t}return Ne(n,r),xe(n)})(Br.EventEmitter),zu=hu;function Ka(r,n){var t=n.size;if(t!==0){var e=r.length;r.length+=t;var a=0;n.forEach(function(i){r[e+a]=i,a++})}}function Mu(r){r=r||{};for(var n=0,t=arguments.length<=1?0:arguments.length-1;n<t;n++){var e=n+1<1||arguments.length<=n+1?void 0:arguments[n+1];e&&Object.assign(r,e)}return r}function qt(r,n){for(var t in n)if(Object.prototype.hasOwnProperty.call(n,t)&&n[t]!==r[t])return!0;return!1}function Wu(r,n){var t=r,e=n;for(var a in t)if(Object.prototype.hasOwnProperty.call(t,a)&&t[a]!==e[a])return!1;for(var i in e)if(Object.prototype.hasOwnProperty.call(e,i)&&e[i]!==t[i])return!1;return!0}function St(r,n,t){t?r.add(n):r.delete(n)}var Bu=zn();const Ou=Wr(Bu);var Uu={easing:"quadraticInOut",duration:150};function pt(r){return r.labelVisibility==="visible"&&r.visibility!=="hidden"}function Za(r){return r.backdropVisibility==="visible"&&r.visibility!=="hidden"}function cr(r){return[r.rotationAlignment==="graph"?1:0,r.labelRotationAlignment==="graph"?1:0]}function Qa(r,n,t){var e=r[n];if(e)for(var a=0;a<e.length;a++){var i=e[a];if(!(t<i.offset||t>=i.offset+i.count)){if(i.count===1)e.splice(a,1);else if(t===i.offset)i.offset++,i.count--;else if(t===i.offset+i.count-1)i.count--;else{var s=t+1,o=i.offset+i.count-s;i.count=t-i.offset,e.splice(a+1,0,{offset:s,count:o})}return}}}function Ja(r,n,t){if(!r[n]){r[n]=[{offset:t,count:1}];return}for(var e=r[n],a=e.length,i=0;i<e.length;i++)if(t<e[i].offset){a=i;break}var s=a>0?e[a-1]:null,o=a<e.length?e[a]:null,l=s&&s.offset+s.count===t,u=o&&t+1===o.offset;l&&u?(s.count+=1+o.count,e.splice(a,1)):l?s.count++:u?(o.offset--,o.count++):e.splice(a,0,{offset:t,count:1})}function ju(r){if(!Ou(r))throw new Error("Sigma: invalid graph instance.")}function Ar(r){var n=De(r.x,2),t=n[0],e=n[1],a=De(r.y,2),i=a[0],s=a[1],o=Math.max(e-t,s-i),l=(e+t)/2,u=(s+i)/2;(o===0||Math.abs(o)===1/0||isNaN(o))&&(o=1),isNaN(l)&&(l=0),isNaN(u)&&(u=0);var d=function(h){return{x:.5+(h.x-l)/o,y:.5+(h.y-u)/o}};return d.applyTo=function(c){c.x=.5+(c.x-l)/o,c.y=.5+(c.y-u)/o},d.inverse=function(c){return{x:l+o*(c.x-.5),y:u+o*(c.y-.5)}},d.ratio=o,d}var Zr={hideEdgesOnMove:!1,hideLabelsOnMove:!1,renderLabels:!0,renderEdgeLabels:!1,edgeLabelAnchors:"nodeLabels",enableEdgeEvents:!1,nodeLabelEvents:!1,edgeLabelEvents:!1,pickingDownSizingRatio:2,nodePickingPadding:0,edgePickingPadding:4,labelPickingPadding:10,stagePadding:30,minEdgeThickness:1.7,antiAliasingFeather:1,antialiasEdges:!0,antialiasNodes:!0,dragTimeout:100,draggedEventsTolerance:3,inertiaDuration:200,inertiaRatio:3,zoomDuration:250,zoomingRatio:1.7,doubleClickTimeout:300,doubleClickZoomingRatio:2.2,doubleClickZoomingDuration:200,tapMoveTolerance:10,zoomToSizeRatioFunction:Math.sqrt,itemSizesReference:"positions",autoRescale:!0,autoRescaleContent:"positions",enableNodeDrag:!1,getDraggedNodes:function(n){return[n]},dragPositionToAttributes:null,labelDensity:1,labelGridCellSize:100,labelRenderedSizeThreshold:6,labelPixelSnapping:!0,minCameraRatio:null,maxCameraRatio:null,enableCameraZooming:!0,enableCameraPanning:!0,enableCameraRotation:!0,enableCameraMouseRotation:!0,cameraPanBoundaries:null,gestureTarget:"graph",sharedGestureWheelMessage:"Use Ctrl + scroll to zoom the graph",sharedGestureAppleWheelMessage:"Use ⌘ + scroll to zoom the graph",sharedGestureTouchMessage:"Use two fingers to move the graph",allowInvalidContainer:!1,DEBUG_displayPickingLayer:!1,DEBUG_logShaders:!1,DEBUG_logRenderStats:!1,DEBUG_gpuTimerQueries:!1};function hr(r){if(typeof r.labelDensity!="number"||r.labelDensity<0)throw new Error("Settings: invalid `labelDensity`. Expecting a positive number.");var n=r.minCameraRatio,t=r.maxCameraRatio;if(typeof n=="number"&&typeof t=="number"&&t<n)throw new Error("Settings: invalid camera ratio boundaries. Expecting `maxCameraRatio` to be greater than `minCameraRatio`.")}function Hu(r){return Mu({},Zr,r)}var $u=new Set(["italic","oblique"]),Vu=new Set(["bold","bolder","lighter"]);function fr(r){for(var n="normal",t="normal",e=r.trim(),a=e.split(/\s+/),i=0,s=0;s<a.length;s++){var o=a[s].toLowerCase();if($u.has(o))t=o,i=s+1;else if(Vu.has(o)||/^\d{3}$/.test(o))n=o,i=s+1;else if(o==="normal")i=s+1;else break}var l=a.slice(i).join(" ");return{family:l||e,weight:n,style:t}}function on(r,n,t){var e=document.createElement(r);if(n)for(var a in n)e.style[a]=n[a];if(t)for(var i in t)e.setAttribute(i,t[i]);return e}function Rr(){return typeof window.devicePixelRatio<"u"?window.devicePixelRatio:1}function qu(r){var n=r.type===WebGL2RenderingContext.FLOAT&&!r.normalized,t=r.type===WebGL2RenderingContext.UNSIGNED_BYTE&&r.size===4&&r.normalized;if(!n&&!t)throw new Error('Attribute "'.concat(r.name,'" is invalid: only non-normalized FLOAT and normalized UNSIGNED_BYTE with size 4 are supported.'));return r.normalized?1:r.size}function gr(r){var n=0;return r.forEach(function(t){return n+=qu(t)}),n}function Ao(r,n,t){var e=r==="VERTEX"?n.VERTEX_SHADER:n.FRAGMENT_SHADER,a=n.createShader(e);if(a===null)throw new Error("loadShader: error while creating the shader");n.shaderSource(a,t),n.compileShader(a);var i=n.getShaderParameter(a,n.COMPILE_STATUS);if(!i){var s=n.getShaderInfoLog(a);throw n.deleteShader(a),new Error(`loadShader: error while compiling the shader:
`.concat(s,`
`).concat(t))}return a}function Qr(r,n){return Ao("VERTEX",r,n)}function Jr(r,n){return Ao("FRAGMENT",r,n)}function ea(r,n){var t=r.createProgram();if(t===null)throw new Error("loadProgram: error while creating the program.");var e,a;for(e=0,a=n.length;e<a;e++)r.attachShader(t,n[e]);r.linkProgram(t);var i=r.getProgramParameter(t,r.LINK_STATUS);if(!i){var s=r.getProgramInfoLog(t);throw r.deleteProgram(t),new Error("loadProgram: error while linking the program: ".concat(s))}return t}function ei(r){var n=r.gl,t=r.buffer,e=r.program,a=r.vertexShader,i=r.fragmentShader;n.deleteShader(a),n.deleteShader(i),n.deleteProgram(e),n.deleteBuffer(t)}function ke(r){return r%1===0?r.toFixed(1):r.toString()}var In=new Map,Ro=new Map,Xu=0;function Do(r,n){var t,e=(t=r.variables)===null||t===void 0||(t=t[n.source||n.name.replace(/^a_/,"")])===null||t===void 0?void 0:t.default,a=typeof e=="number"?e:typeof n.defaultValue=="number"?n.defaultValue:0;return ke(a)}function Bn(r,n,t){var e,a=arguments.length>3&&arguments[3]!==void 0?arguments[3]:function(s){return"v_".concat(s.name.replace(/^a_/,""))},i=[n,t].concat(oe(r.uniforms.filter(function(s){return s.type==="float"}).map(function(s){var o;return ke((o=s.value)!==null&&o!==void 0?o:0)})),oe(((e=r.attributes)!==null&&e!==void 0?e:[]).map(a)));return"sdf_".concat(r.name,"(").concat(i.join(", "),")")}function Yu(r){var n,t=r.name,e=r.uniforms.filter(function(s){return s.type==="float"&&s.value!==void 0&&s.value!==0}).map(function(s){return"".concat(s.name.replace("u_",""),"=").concat(s.value)}).sort(),a=((n=r.attributes)!==null&&n!==void 0?n:[]).map(function(s){var o;return"".concat(s.name,"@").concat((o=s.source)!==null&&o!==void 0?o:"","=").concat(Do(r,s))}),i=[].concat(oe(e),oe(a));return i.length>0&&(t+="#"+i.join("#")),t}function Ku(r){var n=Yu(r);if(!In.has(n)){var t={},e=$(r.uniforms),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;i.type==="float"&&i.value!==void 0&&(t[i.name]=i.value)}}catch(s){e.e(s)}finally{e.f()}In.set(n,{shape:r,uniformValues:t,slug:n}),Ro.set(n,Xu++)}return n}function Rn(r){var n;return(n=Ro.get(r))!==null&&n!==void 0?n:-1}function Co(r){var n=[],t=new Set,e=new Set,a=/mat2 rotate2D\(float angle\)\s*\{[^}]+\}/,i=$(r),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;if(!e.has(o.name)){e.add(o.name);var l=o.glsl;a.test(l)&&(t.has("rotate2D")?l=l.replace(a,""):t.add("rotate2D")),n.push(l)}}}catch(u){i.e(u)}finally{i.f()}return n.join(`
`)}function Zu(){return Co(Array.from(In.values()).map(function(r){return r.shape}))}function Qu(r){var n=Array.from(In.entries());if(n.length===0)return`
float querySDF(int shapeId, vec2 uv, float size) {
  return length(uv) - size;
}
`;var t=n.map(function(e,a){var i=De(e,2),s=i[0],o=i[1].shape,l=Bn(o,"uv","size",function(u){var d=u.name.replace(/^a_/,"");return r!=null&&r.has(d)?"g_".concat(d):Do(o,u)});return"    case ".concat(a,": return ").concat(l,"; // ").concat(s)}).join(`
`);return`
float querySDF(int shapeId, vec2 uv, float size) {
  switch (shapeId) {
`.concat(t,`
    default: return length(uv) - size;
  }
}
`)}function ta(r){return Co(r)}function ln(r){return oe(new Map(r.flatMap(function(n){return n.uniforms}).map(function(n){return[n.name,n]})).values())}function Ju(r,n){if(r.length===0)return`
void queryNodeSDF(int shapeId, vec2 uv, float size) {
  context.sdf = length(uv) - size;
  context.inradiusFactor = 1.0;
}
`;var t=function(c){return Bn(c,"uv","size")},e=function(c){var h,g;return(h=c.inradiusFactorGLSL)!==null&&h!==void 0?h:ke((g=c.inradiusFactor)!==null&&g!==void 0?g:1)};if(r.length===1){var a=r[0];return`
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
`)}var Jt={right:0,left:1,above:2,below:3,over:4},sn=5,ti=3,ko=`
float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
float nodeRadiusGraphSpace = nodeSize * u_correctionRatio / u_sizeRatio * 2.0;
float nodeRadiusNDC = nodeRadiusGraphSpace * matrixScaleX;
float nodeRadiusPixels = nodeRadiusNDC * u_resolution.x / 2.0;
`,Lo=`
mat2 rotate2D(float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return mat2(c, -s, s, c);
}
`,Po=`
vec2 getLabelDirection(float positionMode) {
  if (positionMode < 0.5) return vec2(1.0, 0.0);   // Right
  if (positionMode < 1.5) return vec2(-1.0, 0.0);  // Left
  if (positionMode < 2.5) return vec2(0.0, -1.0);  // Above
  if (positionMode < 3.5) return vec2(0.0, 1.0);   // Below
  return vec2(0.0);                                 // Over (centered)
}
`,ed=`
float sdfBox(vec2 p, vec2 halfSize) {
  vec2 d = abs(p) - halfSize;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
`,td=`
float sdfRotatedBox(vec2 p, vec2 halfSize, float angle) {
  float c = cos(-angle);
  float s = sin(-angle);
  vec2 rotatedP = mat2(c, -s, s, c) * p;
  return sdfBox(rotatedP, halfSize);
}
`,nd=`
float sdfRoundedBox(vec2 p, vec2 halfSize, float radius) {
  vec2 d = abs(p) - halfSize + radius;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
}
`,rd=`
float sdfRoundedRotatedBox(vec2 p, vec2 halfSize, float angle, float radius) {
  float c = cos(-angle);
  float s = sin(-angle);
  vec2 rotatedP = mat2(c, -s, s, c) * p;
  return sdfRoundedBox(rotatedP, halfSize, radius);
}
`,Io=`
vec2 labelBoxCenter(float positionMode, float labelStart, vec2 halfSize, float textHalfY) {
  if (positionMode < 0.5) return vec2(labelStart + halfSize.x, 0.0);    // right
  if (positionMode < 1.5) return vec2(-(labelStart + halfSize.x), 0.0); // left
  if (positionMode < 2.5) return vec2(0.0, -(labelStart + textHalfY));  // above
  if (positionMode < 3.5) return vec2(0.0, labelStart + textHalfY);     // below
  return vec2(0.0);                                                     // over
}
`,na=2,it=`
vec4 readNodeData(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(na,`;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  return texelFetch(nodeDataTexture, coord, 0);
}
`),xt=`
vec4 readNodeFlags(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(na,` + 1;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  return texelFetch(nodeDataTexture, coord, 0);
}
`),ad=`
vec4 readNodeColor(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(na,` + 1;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  vec4 texel = texelFetch(nodeDataTexture, coord, 0);
  float r = floor(texel.b / 65536.0);
  float g = floor(mod(texel.b, 65536.0) / 256.0);
  float b = mod(texel.b, 256.0);
  return vec4(r / 255.0, g / 255.0, b / 255.0, texel.a);
}
`),Mt=`
vec4 readFrameTexel(sampler2D frameTexture, int frameTextureWidth, int index) {
  ivec2 coord = ivec2(index % frameTextureWidth, index / frameTextureWidth);
  return texelFetch(frameTexture, coord, 0);
}
`;function id(r,n){var t=function(s){return Bn(s,"uv","size")};if(r.length===1)return{code:ni(t(r[0])),multiShape:!1};var e=r.map(function(i,s){return"    case ".concat(n?n[s]:s,": return ").concat(t(i),";")}).join(`
`),a=`
float queryShapeSDF(int shapeId, vec2 uv, float size) {
  switch (shapeId) {
`.concat(e,`
    default: return `).concat(t(r[0]),`;
  }
}
int g_shapeId;
`).concat(ni("queryShapeSDF(g_shapeId, uv, size)"),`
`);return{code:a,multiShape:!0}}function ni(r){return`
float findEdgeDistance(vec2 direction, float size) {
  float lo = 0.0, hi = 2.0;
  for (int i = 0; i < 8; i++) {
    float mid = (lo + hi) * 0.5;
    vec2 uv = direction * mid;
    if (`.concat(r,` < 0.0) lo = mid; else hi = mid;
  }
  return (lo + hi) * 0.5;
}
`)}function od(r,n){for(;!{}.hasOwnProperty.call(r,n)&&(r=kt(r))!==null;);return r}function Dr(){return Dr=typeof Reflect<"u"&&Reflect.get?Reflect.get.bind():function(r,n,t){var e=od(r,n);if(e){var a=Object.getOwnPropertyDescriptor(e,n);return a.get?a.get.call(arguments.length<3?r:t):a.value}},Dr.apply(null,arguments)}function Ie(r,n,t,e){var a=Dr(kt(r.prototype),n,t);return typeof a=="function"?function(i){return a.apply(t,i)}:a}var sd=1024,ld=1.5,Fo=-1,ra=(function(){function r(n,t){var e=arguments.length>2&&arguments[2]!==void 0?arguments[2]:sd;ye(this,r),L(this,"texture",null),L(this,"dirty",!1),L(this,"dirtyRangeStart",1/0),L(this,"dirtyRangeEnd",-1),L(this,"indexMap",new Map),L(this,"freeIndices",[]),L(this,"nextIndex",0),this.gl=n,this.maxTextureSize=n.getParameter(n.MAX_TEXTURE_SIZE),this.TEXELS_PER_ITEM=t,this.capacity=this.roundUpToPowerOfTwo(e);var a=this.computeTextureDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.data=new Float32Array(this.textureWidth*this.textureHeight*4),this.createTexture()}return xe(r,[{key:"computeTextureDimensions",value:function(t){var e=t*this.TEXELS_PER_ITEM,a=Math.min(e,this.maxTextureSize),i=Math.ceil(e/a);return{width:a,height:i}}},{key:"roundUpToPowerOfTwo",value:function(t){return Math.pow(2,Math.ceil(Math.log2(Math.max(1,t))))}},{key:"createTexture",value:function(){var t=this.gl;this.texture=t.createTexture(),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture),t.texImage2D(t.TEXTURE_2D,0,t.RGBA32F,this.textureWidth,this.textureHeight,0,t.RGBA,t.FLOAT,this.data),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),t.bindTexture(t.TEXTURE_2D,null)}},{key:"resize",value:function(t){if(!(t<=this.capacity)){var e=this.roundUpToPowerOfTwo(Math.ceil(t*ld)),a=this.gl,i=this.computeTextureDimensions(e),s=new Float32Array(i.width*i.height*4);s.set(this.data),this.texture&&a.deleteTexture(this.texture),this.data=s,this.capacity=e,this.textureWidth=i.width,this.textureHeight=i.height,this.createTexture(),this.dirty=!0,this.dirtyRangeStart=0,this.dirtyRangeEnd=this.nextIndex}}},{key:"allocate",value:function(t){var e=this.indexMap.get(t);if(e!==void 0)return e;var a;return this.freeIndices.length>0?a=this.freeIndices.pop():(a=this.nextIndex++,a>=this.capacity&&this.resize(a+1)),this.indexMap.set(t,a),a}},{key:"free",value:function(t){var e=this.indexMap.get(t);if(e!==void 0){this.indexMap.delete(t),this.freeIndices.push(e);for(var a=e*this.TEXELS_PER_ITEM*4,i=0;i<this.TEXELS_PER_ITEM*4;i++)this.data[a+i]=0;this.markDirty(e)}}},{key:"getIndex",value:function(t){var e;return(e=this.indexMap.get(t))!==null&&e!==void 0?e:-1}},{key:"has",value:function(t){return this.indexMap.has(t)}},{key:"markDirty",value:function(t){this.dirty=!0,this.dirtyRangeStart=Math.min(this.dirtyRangeStart,t),this.dirtyRangeEnd=Math.max(this.dirtyRangeEnd,t+1)}},{key:"upload",value:function(){if(!(!this.dirty||!this.texture)){var t=this.gl,e=this.textureWidth;t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture);var a=this.dirtyRangeStart*this.TEXELS_PER_ITEM,i=Math.min(this.dirtyRangeEnd*this.TEXELS_PER_ITEM,this.capacity*this.TEXELS_PER_ITEM);if(a<i)for(var s=Math.floor(a/e),o=Math.floor((i-1)/e),l=s;l<=o;l++){var u=l*e,d=Math.min(u+e,this.capacity*this.TEXELS_PER_ITEM),c=Math.max(a,u),h=Math.min(i,d);if(c<h){var g=c-u,v=h-c,_=this.data.subarray(c*4,h*4);t.texSubImage2D(t.TEXTURE_2D,0,g,l,v,1,t.RGBA,t.FLOAT,_)}}t.bindTexture(t.TEXTURE_2D,null),this.dirty=!1,this.dirtyRangeStart=1/0,this.dirtyRangeEnd=-1}}},{key:"bind",value:function(t){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.texture)}},{key:"getTexture",value:function(){return this.texture}},{key:"getCapacity",value:function(){return this.capacity}},{key:"getTextureWidth",value:function(){return this.textureWidth}},{key:"getTextureHeight",value:function(){return this.textureHeight}},{key:"getTexelsPerItem",value:function(){return this.TEXELS_PER_ITEM}},{key:"getCount",value:function(){return this.indexMap.size}},{key:"getHighWaterMark",value:function(){return this.nextIndex}},{key:"isDirty",value:function(){return this.dirty}},{key:"clear",value:function(){this.indexMap.clear(),this.freeIndices=[],this.nextIndex=0,this.data.fill(0),this.dirty=!0,this.dirtyRangeStart=0,this.dirtyRangeEnd=this.capacity}},{key:"restore",value:function(){this.createTexture(),this.dirty=!1,this.dirtyRangeStart=1/0,this.dirtyRangeEnd=-1}},{key:"kill",value:function(){this.texture&&(this.gl.deleteTexture(this.texture),this.texture=null),this.indexMap.clear(),this.freeIndices=[]}}])})();function $e(r){var n={},t={},e=0,a=$(r),i;try{for(a.s();!(i=a.n()).done;){var s=i.value,o=$(s.attributes),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.name.replace(/^a_/,"");d in n||(n[d]=e,t[d]=u,e+=u.size)}}catch(c){o.e(c)}finally{o.f()}}}catch(c){a.e(c)}finally{a.f()}return{floatsPerItem:e,texelsPerItem:Math.max(1,Math.ceil(e/4)),offsets:n,specs:t}}var On=(function(r){function n(t,e,a){var i;return ye(this,n),i=Fe(this,n,[t,e.texelsPerItem,a]),i.floatsPerItem=e.floatsPerItem,i}return Ne(n,r),xe(n,[{key:"updateAllAttributes",value:function(e,a){var i=this.indexMap.get(e);i===void 0&&(i=this.allocate(e));for(var s=i*this.TEXELS_PER_ITEM*4,o=Math.min(a.length,this.floatsPerItem),l=0;l<o;l++)this.data[s+l]=a[l];this.markDirty(i)}},{key:"updateAllAttributesAtRow",value:function(e,a){e>=this.capacity&&this.resize(e+1);for(var i=e*this.TEXELS_PER_ITEM*4,s=Math.min(a.length,this.floatsPerItem),o=0;o<s;o++)this.data[i+o]=a[o];this.markDirty(e)}}])})(ra);function Un(r,n,t){for(var e=[],a=new Set,i=0;i<r.length;i++){var s=r[i],o=$(s.attributes),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.name.replace(/^a_/,"");if(!a.has(d)){a.add(d);var c=n.offsets[d];if(c!==void 0){var h=t?.get(i);e.push({sourceKey:u.source||d,packedOffset:c,size:u.size,isColor:u.size===4&&!!u.normalized,defaultNum:typeof u.defaultValue=="number"?u.defaultValue:u.defaultValue===!0?1:0,defaultColor:typeof u.defaultValue=="string"?u.defaultValue:"",sourceIndex:i,hasLifecycleHook:!!(h!=null&&h.getAttributeData)})}}}}catch(g){o.e(g)}finally{o.f()}}return e}function jn(r,n,t,e,a,i){t.fill(0);for(var s=0,o=r.length;s<o;s++){var l=r[s],u=l.packedOffset,d=void 0;if(l.hasLifecycleHook){var c=a.get(l.sourceIndex-i);d=c.getAttributeData(n,l.sourceKey),d===null&&(d=n[l.sourceKey])}else d=n[l.sourceKey];if(l.isColor){var h=typeof d=="string"?d:l.defaultColor||e,g=bt(h),v=De(g,4),_=v[0],m=v[1],f=v[2],b=v[3];t[u]=_/255,t[u+1]=m/255,t[u+2]=f/255,t[u+3]=b/255}else if(l.size===1)t[u]=typeof d=="number"?d:typeof d=="boolean"?d?1:0:l.defaultNum;else{var y=Array.isArray(d)?d:null;if(y)for(var p=0;p<l.size;p++){var x;t[u+p]=(x=y[p])!==null&&x!==void 0?x:0}}}}var pn=["r","g","b","a"];function Lt(r,n){var t=r.offsets,e=r.specs,a=r.texelsPerItem,i=r.floatsPerItem,s=Object.keys(t);if(s.length===0||i===0)return{fetchCode:"",varyingAssignments:""};var o=n.varPrefix,l=n.baseTexelExpr,u=n.textureWidthUniform,d=n.textureSamplerUniform,c=n.outputPrefix,h=c===void 0?"v_":c,g=[];g.push("  int ".concat(o,"BaseTexel = ").concat(l,";")),g.push("");for(var v=0;v<a;v++)g.push("  ivec2 ".concat(o,"Coord").concat(v," = ivec2((").concat(o,"BaseTexel + ").concat(v,") % ").concat(u,", (").concat(o,"BaseTexel + ").concat(v,") / ").concat(u,");")),g.push("  vec4 ".concat(o,"Texel").concat(v," = texelFetch(").concat(d,", ").concat(o,"Coord").concat(v,", 0);"));g.push("");for(var _=[],m=function(){var p=b[f],x=e[p],T=t[p],w=Math.floor(T/4),A=T%4,C="".concat(o,"Texel").concat(w),R="".concat(o,"Texel").concat(w+1),G="".concat(o,"Fetched_").concat(p);if(x.size===1)g.push("  float ".concat(G," = ").concat(C,".").concat(pn[A],";"));else if(x.size===4&&A===0)g.push("  vec4 ".concat(G," = ").concat(C,";"));else{var D=A+x.size;if(D<=4){var S="vec".concat(x.size),z=pn.slice(A,D).join("");g.push("  ".concat(S," ").concat(G," = ").concat(C,".").concat(z,";"))}else{var M=x.size===4?"vec4":"vec".concat(x.size),P=pn.slice(A).map(function(F){return"".concat(C,".").concat(F)}),E=pn.slice(0,D-4).map(function(F){return"".concat(R,".").concat(F)}),I=[].concat(oe(P),oe(E)).join(", ");g.push("  ".concat(M," ").concat(G," = ").concat(M,"(").concat(I,");"))}}_.push("  ".concat(h).concat(p," = ").concat(G,";"))},f=0,b=s;f<b.length;f++)m();return{fetchCode:g.join(`
`),varyingAssignments:_.join(`
`)}}function aa(r,n,t){if(!(!n||t.type==="sampler2D"))switch(t.type){case"float":r.uniform1f(n,t.value);break;case"int":case"bool":r.uniform1i(n,t.value);break;case"vec2":r.uniform2fv(n,t.value);break;case"vec3":r.uniform3fv(n,t.value);break;case"vec4":r.uniform4fv(n,t.value);break;case"mat3":r.uniformMatrix3fv(n,!1,t.value);break;case"mat4":r.uniformMatrix4fv(n,!1,t.value);break}}var ud=L(L(L(L(L(L(L(L({},WebGL2RenderingContext.BOOL,1),WebGL2RenderingContext.BYTE,1),WebGL2RenderingContext.UNSIGNED_BYTE,1),WebGL2RenderingContext.SHORT,2),WebGL2RenderingContext.UNSIGNED_SHORT,2),WebGL2RenderingContext.INT,4),WebGL2RenderingContext.UNSIGNED_INT,4),WebGL2RenderingContext.FLOAT,4);function mn(r){var n=r.match(/^(#version[^\n]*\n)/);return n?n[1]+`#define PICKING_MODE
`+r.slice(n[1].length):`#define PICKING_MODE
`+r}var ct=(function(){function r(n,t,e){ye(this,r),L(this,"floats",new Float32Array),L(this,"ints",new Uint32Array),L(this,"constantArray",new Float32Array),L(this,"capacity",0),L(this,"verticesCount",0),L(this,"bufferGeneration",0),L(this,"uploadedGeneration",new Map),L(this,"constantBufferGeneration",0),L(this,"uploadedConstantGeneration",new Map),L(this,"renderOffset",0),L(this,"renderCount",-1),L(this,"debugStats",{drawCalls:0,verticesDrawn:0,bufferUploadBytes:0}),L(this,"shadersLogged",!1),L(this,"pickProgram",null);var a=this.getDefinition();if(this.VERTICES=a.VERTICES,this.VERTEX_SHADER_SOURCE=a.VERTEX_SHADER_SOURCE,this.FRAGMENT_SHADER_SOURCE=a.FRAGMENT_SHADER_SOURCE,this.UNIFORMS=a.UNIFORMS,this.ATTRIBUTES=a.ATTRIBUTES,this.METHOD=a.METHOD,this.CONSTANT_ATTRIBUTES="CONSTANT_ATTRIBUTES"in a?a.CONSTANT_ATTRIBUTES:[],this.CONSTANT_DATA="CONSTANT_DATA"in a?a.CONSTANT_DATA:[],this.isInstanced="CONSTANT_ATTRIBUTES"in a,this.ATTRIBUTES_ITEMS_COUNT=gr(this.ATTRIBUTES),this.STRIDE=this.VERTICES*this.ATTRIBUTES_ITEMS_COUNT,this.renderer=e,this.normalProgram=this.getProgramInfo("normal",n,a.VERTEX_SHADER_SOURCE,a.FRAGMENT_SHADER_SOURCE,null),this.pickProgram=this.getProgramInfo("pick",n,mn(a.VERTEX_SHADER_SOURCE),mn(a.FRAGMENT_SHADER_SOURCE),null),this.isInstanced){var i=gr(this.CONSTANT_ATTRIBUTES);if(this.CONSTANT_DATA.length!==this.VERTICES)throw new Error("Program: error while getting constant data (expected ".concat(this.VERTICES," items, received ").concat(this.CONSTANT_DATA.length," instead)"));this.constantArray=new Float32Array(this.CONSTANT_DATA.length*i);for(var s=0;s<this.CONSTANT_DATA.length;s++){var o=this.CONSTANT_DATA[s];if(o.length!==i)throw new Error("Program: error while getting constant data (one vector has ".concat(o.length," items instead of ").concat(i,")"));for(var l=0;l<o.length;l++)this.constantArray[s*i+l]=o[l]}this.STRIDE=this.ATTRIBUTES_ITEMS_COUNT}}return xe(r,[{key:"kill",value:function(){ei(this.normalProgram),this.pickProgram&&ei(this.pickProgram)}},{key:"resetDebugStats",value:function(){this.debugStats.drawCalls=0,this.debugStats.verticesDrawn=0,this.debugStats.bufferUploadBytes=0}},{key:"getProgramInfo",value:function(t,e,a,i,s){var o=e.createBuffer();if(o===null)throw new Error("Program: error while creating the WebGL buffer.");var l=Qr(e,a),u=Jr(e,i),d=ea(e,[l,u]),c={};this.UNIFORMS.forEach(function(v){var _=e.getUniformLocation(d,v);_&&(c[v]=_)});var h={};this.ATTRIBUTES.forEach(function(v){h[v.name]=e.getAttribLocation(d,v.name)});var g;if(this.isInstanced&&(this.CONSTANT_ATTRIBUTES.forEach(function(v){h[v.name]=e.getAttribLocation(d,v.name)}),g=e.createBuffer(),g===null))throw new Error("Program: error while creating the WebGL constant buffer.");return{name:t,program:d,gl:e,frameBuffer:s,buffer:o,constantBuffer:g||{},uniformLocations:c,attributeLocations:h,isPicking:t==="pick",vertexShader:l,fragmentShader:u}}},{key:"bindProgram",value:function(t){var e=this,a=0,i=t.gl,s=t.buffer;if(this.isInstanced){if(i.bindBuffer(i.ARRAY_BUFFER,t.constantBuffer),a=0,this.CONSTANT_ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a,!1)}),this.uploadedConstantGeneration.get(t.constantBuffer)!==this.constantBufferGeneration){var l;i.bufferData(i.ARRAY_BUFFER,this.constantArray,i.STATIC_DRAW),this.uploadedConstantGeneration.set(t.constantBuffer,this.constantBufferGeneration),(l=this.renderer)!==null&&l!==void 0&&l.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.constantArray.byteLength)}if(i.bindBuffer(i.ARRAY_BUFFER,t.buffer),a=this.renderOffset*this.ATTRIBUTES_ITEMS_COUNT*Float32Array.BYTES_PER_ELEMENT,this.ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a,!0)}),this.uploadedGeneration.get(s)!==this.bufferGeneration){var u;i.bufferData(i.ARRAY_BUFFER,this.floats,i.DYNAMIC_DRAW),this.uploadedGeneration.set(s,this.bufferGeneration),(u=this.renderer)!==null&&u!==void 0&&u.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.floats.byteLength)}}else if(i.bindBuffer(i.ARRAY_BUFFER,s),a=0,this.ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a)}),this.uploadedGeneration.get(s)!==this.bufferGeneration){var o;i.bufferData(i.ARRAY_BUFFER,this.floats,i.DYNAMIC_DRAW),this.uploadedGeneration.set(s,this.bufferGeneration),(o=this.renderer)!==null&&o!==void 0&&o.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.floats.byteLength)}i.bindBuffer(i.ARRAY_BUFFER,null)}},{key:"unbindProgram",value:function(t){var e=this;this.isInstanced?(this.CONSTANT_ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t,!1)}),this.ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t,!0)})):this.ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t)})}},{key:"bindAttribute",value:function(t,e,a,i){var s=ud[t.type];if(typeof s!="number")throw new Error('Program.bind: yet unsupported attribute type "'.concat(t.type,'"'));var o=e.attributeLocations[t.name],l=e.gl;if(o!==-1){l.enableVertexAttribArray(o);var u=this.isInstanced?(i?this.ATTRIBUTES_ITEMS_COUNT:gr(this.CONSTANT_ATTRIBUTES))*Float32Array.BYTES_PER_ELEMENT:this.ATTRIBUTES_ITEMS_COUNT*Float32Array.BYTES_PER_ELEMENT;l.vertexAttribPointer(o,t.size,t.type,t.normalized||!1,u,a),this.isInstanced&&i&&l.vertexAttribDivisor(o,1)}return t.size*s}},{key:"unbindAttribute",value:function(t,e,a){var i=e.attributeLocations[t.name],s=e.gl;i!==-1&&(s.disableVertexAttribArray(i),this.isInstanced&&a&&s.vertexAttribDivisor(i,0))}},{key:"reallocate",value:function(t){t!==this.capacity&&(this.capacity=t,this.verticesCount=this.VERTICES*t,this.floats=new Float32Array(this.isInstanced?this.capacity*this.ATTRIBUTES_ITEMS_COUNT:this.verticesCount*this.ATTRIBUTES_ITEMS_COUNT),this.ints=new Uint32Array(this.floats.buffer),this.invalidateBuffers())}},{key:"invalidateBuffers",value:function(){this.bufferGeneration++,this.constantBufferGeneration++}},{key:"hasNothingToRender",value:function(){return this.verticesCount===0}},{key:"setTypedUniform",value:function(t,e){var a;aa(e.gl,(a=e.uniformLocations[t.name])!==null&&a!==void 0?a:null,t)}},{key:"renderProgram",value:function(t,e){var a=e.gl,i=e.program,s=e.isPicking;s?a.disable(a.BLEND):a.enable(a.BLEND),a.useProgram(i),this.setUniforms(t,e),this.drawWebGL(this.METHOD,e)}},{key:"render",value:function(t,e,a){var i;if(!this.shadersLogged&&(i=this.renderer)!==null&&i!==void 0&&i.getSetting("DEBUG_logShaders")&&(this.shadersLogged=!0,console.log("[sigma] DEBUG_logShaders: ".concat(this.constructor.name),{normal:{vertexShaderSource:this.VERTEX_SHADER_SOURCE,fragmentShaderSource:this.FRAGMENT_SHADER_SOURCE},pick:{vertexShaderSource:mn(this.VERTEX_SHADER_SOURCE),fragmentShaderSource:mn(this.FRAGMENT_SHADER_SOURCE)}})),!this.hasNothingToRender()){this.renderOffset=e??0,this.renderCount=a??-1;var s=this.normalProgram.gl;if(s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,t.width*t.pixelRatio,t.height*t.pixelRatio),this.bindProgram(this.normalProgram),this.renderProgram(t,this.normalProgram),this.unbindProgram(this.normalProgram),this.pickProgram&&t.pickingFrameBuffer){var o=Math.ceil(t.width*t.pixelRatio/t.downSizingRatio),l=Math.ceil(t.height*t.pixelRatio/t.downSizingRatio);s.bindFramebuffer(s.FRAMEBUFFER,t.pickingFrameBuffer),s.viewport(0,0,o,l),this.bindProgram(this.pickProgram),this.renderProgram(t,this.pickProgram),this.unbindProgram(this.pickProgram),s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,t.width*t.pixelRatio,t.height*t.pixelRatio)}}}},{key:"drawWebGL",value:function(t,e){var a,i=e.gl,s=this.renderCount>=0?this.renderCount:this.capacity;(a=this.renderer)!==null&&a!==void 0&&a.getSetting("DEBUG_logRenderStats")&&(this.debugStats.drawCalls++,this.debugStats.verticesDrawn+=s*this.VERTICES),this.isInstanced?i.drawArraysInstanced(t,0,this.VERTICES,s):i.drawArrays(t,this.renderOffset*this.VERTICES,s*this.VERTICES)}}])})(),gt=2,ia=7,dd={below:0,above:1,left:2,right:3};function cd(){var r=`#version 300 es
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

`.concat(it,`
`).concat(xt,`
`).concat(Mt,`
`).concat(Io,`
`).concat(Lo,`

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
  float gap = `).concat(gt.toFixed(1),` * zoomScale * u_pixelRatio;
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
`);return r}var hd=`#version 300 es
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
`;function fd(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:sn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=cd(),c=hd,h=(function(g){function v(){var _;ye(this,v);for(var m=arguments.length,f=new Array(m),b=0;b<m;b++)f[b]=arguments[b];return _=Fe(this,v,[].concat(f)),L(_,"totalCount",0),L(_,"bufferCapacity",0),_}return Ne(v,g),xe(v,[{key:"getDefinition",value:function(){var m=WebGL2RenderingContext,f=m.FLOAT,b=m.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:c,METHOD:b,UNIFORMS:["u_matrix","u_resolution","u_labelPixelSnapping","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_atlasTexture"],ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:f},{name:"a_atlasRect",size:4,type:f},{name:"a_attachmentSize",size:2,type:f},{name:"a_positionMode",size:1,type:f},{name:"a_attachmentPlacement",size:1,type:f},{name:"a_labelWidth",size:1,type:f},{name:"a_labelHeight",size:1,type:f},{name:"a_textHeight",size:1,type:f},{name:"a_labelAngle",size:1,type:f}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:f}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processAttachment",value:function(m,f){var b=this.floats,y=m*this.STRIDE;b[y++]=f.nodeIndex,b[y++]=f.atlasX,b[y++]=f.atlasY,b[y++]=f.atlasW,b[y++]=f.atlasH,b[y++]=f.attachWidth,b[y++]=f.attachHeight,b[y++]=f.positionMode,b[y++]=f.attachmentPlacement,b[y++]=f.labelWidth,b[y++]=f.labelHeight,b[y++]=f.textHeight,b[y++]=f.labelAngle}},{key:"setUniforms",value:function(m,f){var b=f.gl,y=f.uniformLocations;b.uniformMatrix3fv(y.u_matrix,!1,m.matrix),b.uniform2f(y.u_resolution,m.width*m.pixelRatio,m.height*m.pixelRatio),b.uniform1f(y.u_labelPixelSnapping,m.labelPixelSnapping),b.uniform1f(y.u_sizeRatio,m.sizeRatio),b.uniform1f(y.u_correctionRatio,m.correctionRatio),b.uniform1f(y.u_cameraAngle,m.cameraAngle),b.uniform1f(y.u_pixelRatio,m.pixelRatio),b.uniform1f(y.u_labelMargin,v.labelMargin),b.uniform1f(y.u_zoomLabelSizeRatio,1/u(m.zoomRatio)),b.uniform1i(y.u_nodeDataTexture,m.nodeDataTextureUnit),b.uniform1i(y.u_nodeDataTextureWidth,m.nodeDataTextureWidth),b.uniform1i(y.u_nodeFrameTexture,m.nodeFrameTextureUnit),b.uniform1i(y.u_nodeFrameTextureWidth,m.nodeFrameTextureWidth),b.uniform1i(y.u_atlasTexture,ia)}},{key:"reallocateAttachments",value:function(m){this.totalCount=m,m>this.bufferCapacity&&(this.bufferCapacity=Math.max(m,Math.ceil(this.bufferCapacity*1.5)||10),Ie(v,"reallocate",this)([this.bufferCapacity]))}},{key:"hasNothingToRender",value:function(){return this.totalCount===0}},{key:"drawWebGL",value:function(m,f){var b=f.gl;this.totalCount!==0&&b.drawArraysInstanced(m,0,this.VERTICES,this.totalCount)}}])})(ct);return L(h,"labelMargin",l),new h(r,n,t)}var ut=5;function Hn(r,n){return[].concat(oe(n),oe(r.map(function(t){var e;return{attributes:(e=t.attributes)!==null&&e!==void 0?e:[]}})))}function Wt(r,n){var t=$e(Hn(r,n)),e=new Set(r.flatMap(function(u){var d;return(d=u.attributes)!==null&&d!==void 0?d:[]}).map(function(u){return u.name.replace(/^a_/,"")})),a={},i={},s=$(e),o;try{for(s.s();!(o=s.n()).done;){var l=o.value;a[l]=t.offsets[l],i[l]=t.specs[l]}}catch(u){s.e(u)}finally{s.f()}return K(K({},t),{},{offsets:a,specs:i})}function gd(r,n){var t=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_pickingPadding","u_nodeDataTexture","u_layerAttributeTexture"]),e=new Set,a=r.flatMap(function(g){return g.uniforms}).filter(function(g){return t.has(g.name)||e.has(g.name)?!1:(e.add(g.name),!0)}).map(function(g){return"uniform ".concat(g.type," ").concat(g.name,";")}).join(`
`),i=n.flatMap(function(g){return g.uniforms}).filter(function(g){return t.has(g.name)||e.has(g.name)?!1:(e.add(g.name),!0)}).map(function(g){return"uniform ".concat(g.type," ").concat(g.name,";")}).join(`
`),s=Hn(r,n),o=new Set,l=s.flatMap(function(g){return g.attributes}).filter(function(g){var v=g.name.replace(/^a_/,"");return o.has(v)?!1:(o.add(v),!0)}).map(function(g){var v=g.name.replace(/^a_/,""),_=g.size===1?"float":"vec".concat(g.size);return"out ".concat(_," v_").concat(v,";")}).join(`
`),u=Lt($e(s),{varPrefix:"layer",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),d=u.fetchCode,c=u.varyingAssignments,h=`#version 300 es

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
`).concat(it,`
`).concat(xt,`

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
`);return h}function vd(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:!0,a=n.map(function(v,_){var m="layer_".concat(v.name),f=[].concat(oe(v.attributes.map(function(b){return"v_".concat(b.name.replace(/^a_/,""))})),oe(v.uniforms.map(function(b){return b.name}))).join(", ");return"  // Layer ".concat(_+1,": ").concat(v.name,`
  color = blendOver(color, `).concat(m,"(").concat(f,"));")}).join(`

`),i=new Set(["u_correctionRatio"]),s=new Set,o=r.flatMap(function(v){return v.uniforms}).filter(function(v){return i.has(v.name)||s.has(v.name)?!1:(s.add(v.name),!0)}).map(function(v){return"uniform ".concat(v.type," ").concat(v.name,";")}).join(`
`),l=n.flatMap(function(v){return v.uniforms}).filter(function(v){return i.has(v.name)||s.has(v.name)?!1:(s.add(v.name),!0)}).map(function(v){return"uniform ".concat(v.type," ").concat(v.name,";")}).join(`
`),u=new Set,d=Hn(r,n).flatMap(function(v){return v.attributes}).filter(function(v){var _=v.name.replace(/^a_/,"");return u.has(_)?!1:(u.add(_),!0)}).map(function(v){var _=v.name.replace(/^a_/,""),m=v.size===1?"float":"vec".concat(v.size);return"in ".concat(m," v_").concat(_,";")}).join(`
`),c=ta(r),h=Ju(r,t),g=`#version 300 es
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
`).concat(n.map(function(v){return v.glsl}).join(`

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
`);return g}function pd(r,n){var t=new Set;return t.add("u_matrix"),t.add("u_sizeRatio"),t.add("u_correctionRatio"),t.add("u_cameraAngle"),t.add("u_pickingPadding"),t.add("u_nodeDataTexture"),t.add("u_nodeDataTextureWidth"),t.add("u_layerAttributeTexture"),t.add("u_layerAttributeTextureWidth"),t.add("u_layerAttributeTexelsPerNode"),r.forEach(function(e){e.uniforms.forEach(function(a){return t.add(a.name)})}),n.forEach(function(e){e.uniforms.forEach(function(a){return t.add(a.name)})}),Array.from(t)}function md(r){var n=WebGL2RenderingContext,t=n.UNSIGNED_BYTE,e=n.FLOAT;return[{name:"a_nodeIndex",size:1,type:e},{name:"a_id",size:4,type:t,normalized:!0},{name:"a_opacity",size:1,type:e}]}function ri(r){var n=r.shapes,t=r.layers,e=r.shapeGlobalIds,a=r.antialias,i=a===void 0?!0:a;return{vertexShader:gd(n,t),fragmentShader:vd(n,t,e,i),uniforms:pd(n,t),attributes:md()}}function No(r,n,t){var e=Wt(r,n),a=e.specs;return Object.keys(a).map(function(i){return"flat ".concat(t," ").concat(a[i].size===1?"float":"vec".concat(a[i].size)," v_").concat(i,";")}).join(`
`)}function bd(r){var n,t,e=r.shapes,a=r.layers,i=r.shapeGlobalIds,s=Lt(Wt(e,a),{varPrefix:"nodeAttr",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),o=e.length===1?"float inradiusFactor = ".concat(ke((n=e[0].inradiusFactor)!==null&&n!==void 0?n:1),";"):"float inradiusFactor = ".concat(ke((t=e[0].inradiusFactor)!==null&&t!==void 0?t:1),`;
  switch (int(shapeId)) {
`).concat(e.map(function(u,d){var c,h=i?i[d]:d;return"    case ".concat(h,": inradiusFactor = ").concat(ke((c=u.inradiusFactor)!==null&&c!==void 0?c:1),"; break;")}).join(`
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
`.concat(No(e,a,"out"),`

`).concat(it,`
`).concat(xt,`
`).concat(Mt,`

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

  `).concat(ko,`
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
`);return l}function yd(r){var n=r.shapes,t=r.layers,e=r.shapeGlobalIds,a=ta(n),i=ln(n).map(function(h){return"uniform ".concat(h.type," ").concat(h.name,";")}).join(`
`),s=function(g){return Bn(g,"nodeUV","1.0")},o;if(n.length===1)o="float nodeSdfNormalized = ".concat(s(n[0]),";");else{var l=n.map(function(h,g){var v=e?e[g]:g;return"    case ".concat(v,": nodeSdfNormalized = ").concat(s(h),"; break;")}).join(`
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
`.concat(No(n,t,"in"),`

uniform float u_cameraAngle;
`).concat(i,`

layout(location = 0) out vec4 fragColor;
layout(location = 1) out vec4 fragPicking;

`).concat(a,`
`).concat(ed,`
`).concat(td,`
`).concat(nd,`
`).concat(rd,`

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
`);return c}function xd(r){var n=["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_labelPixelSnapping","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode"],t=$(ln(r)),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.includes(a.name)||n.push(a.name)}}catch(i){t.e(i)}finally{t.f()}return n}function _d(r){return{vertexShader:bd(r),fragmentShader:yd(r),uniforms:xd(r.shapes)}}function Td(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=e.shapes,u=e.layers,d=e.getAttributeTexture,c=e.shapeGlobalIds;if(l.length===0)throw new Error("createBackdropProgram: at least one shape must be provided in 'shapes'");var h=(a=o.margin)!==null&&a!==void 0?a:5,g=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},v={shapes:l,layers:u,shapeGlobalIds:c},_=_d(v),m=(function(f){function b(){var y;ye(this,b);for(var p=arguments.length,x=new Array(p),T=0;T<p;T++)x[T]=arguments[T];return y=Fe(this,b,[].concat(x)),L(y,"totalBackdropCount",0),L(y,"bufferCapacity",0),y}return Ne(b,f),xe(b,[{key:"getDefinition",value:function(){var p=WebGL2RenderingContext,x=p.FLOAT,T=p.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:_.vertexShader,FRAGMENT_SHADER_SOURCE:_.fragmentShader,METHOD:T,UNIFORMS:_.uniforms,ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:x},{name:"a_labelWidth",size:1,type:x},{name:"a_labelHeight",size:1,type:x},{name:"a_textHeight",size:1,type:x},{name:"a_positionMode",size:1,type:x},{name:"a_labelAngle",size:1,type:x},{name:"a_backdropColor",size:4,type:x},{name:"a_backdropShadowColor",size:4,type:x},{name:"a_backdropShadowBlur",size:1,type:x},{name:"a_backdropPadding",size:1,type:x},{name:"a_backdropBorderColor",size:4,type:x},{name:"a_backdropExtra",size:4,type:x},{name:"a_labelBoxOffset",size:2,type:x}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:x}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processBackdrop",value:function(p,x){var T=this.floats,w=this.STRIDE,A=p*w;T[A++]=x.nodeIndex,T[A++]=x.labelWidth,T[A++]=x.labelHeight,T[A++]=x.textHeight,T[A++]=Jt[x.position],T[A++]=x.labelAngle,T[A++]=x.backdropColor[0],T[A++]=x.backdropColor[1],T[A++]=x.backdropColor[2],T[A++]=x.backdropColor[3],T[A++]=x.backdropShadowColor[0],T[A++]=x.backdropShadowColor[1],T[A++]=x.backdropShadowColor[2],T[A++]=x.backdropShadowColor[3],T[A++]=x.backdropShadowBlur,T[A++]=x.backdropPadding,T[A++]=x.backdropBorderColor[0],T[A++]=x.backdropBorderColor[1],T[A++]=x.backdropBorderColor[2],T[A++]=x.backdropBorderColor[3],T[A++]=x.backdropBorderWidth,T[A++]=x.backdropCornerRadius,T[A++]=x.backdropLabelPadding,T[A++]=x.backdropArea,T[A++]=x.labelBoxOffset[0],T[A++]=x.labelBoxOffset[1]}},{key:"setUniforms",value:function(p,x){var T=x.gl,w=x.uniformLocations;T.uniformMatrix3fv(w.u_matrix,!1,p.matrix),T.uniform1f(w.u_sizeRatio,p.sizeRatio),T.uniform1f(w.u_correctionRatio,p.correctionRatio),T.uniform1f(w.u_cameraAngle,p.cameraAngle),T.uniform2f(w.u_resolution,p.width*p.pixelRatio,p.height*p.pixelRatio),T.uniform1f(w.u_pixelRatio,p.pixelRatio),T.uniform1f(w.u_labelMargin,b.labelMargin),T.uniform1f(w.u_zoomLabelSizeRatio,1/g(p.zoomRatio)),T.uniform1f(w.u_labelPixelSnapping,p.labelPixelSnapping),T.uniform1i(w.u_nodeDataTexture,p.nodeDataTextureUnit),T.uniform1i(w.u_nodeDataTextureWidth,p.nodeDataTextureWidth),T.uniform1i(w.u_nodeFrameTexture,p.nodeFrameTextureUnit),T.uniform1i(w.u_nodeFrameTextureWidth,p.nodeFrameTextureWidth);var A=d();w.u_layerAttributeTexture&&A&&(A.bind(ut),T.uniform1i(w.u_layerAttributeTexture,ut),T.uniform1i(w.u_layerAttributeTextureWidth,A.getTextureWidth()),T.uniform1i(w.u_layerAttributeTexelsPerNode,A.getTexelsPerItem()));var C=$(ln(l)),R;try{for(C.s();!(R=C.n()).done;){var G=R.value;this.setTypedUniform(G,x)}}catch(D){C.e(D)}finally{C.f()}}},{key:"hasNothingToRender",value:function(){return this.totalBackdropCount===0}},{key:"drawWebGL",value:function(p,x){var T=x.gl;this.totalBackdropCount!==0&&(this.isInstanced?T.drawArraysInstanced(p,0,this.VERTICES,this.totalBackdropCount):T.drawArrays(p,0,this.totalBackdropCount*this.VERTICES))}},{key:"reallocate",value:function(p){this.totalBackdropCount=p,p>this.bufferCapacity&&(this.bufferCapacity=Math.max(p,Math.ceil(this.bufferCapacity*1.5)||10),Ie(b,"reallocate",this)([this.bufferCapacity]))}}])})(ct);return L(m,"labelMargin",h),new m(r,n,t)}var Go=(function(r){function n(){var t;ye(this,n);for(var e=arguments.length,a=new Array(e),i=0;i<e;i++)a[i]=arguments[i];return t=Fe(this,n,[].concat(a)),L(t,"totalCharacterCount",0),L(t,"bufferCapacity",0),t}return Ne(n,r),xe(n,[{key:"processLabel",value:function(e,a,i){if(i.hidden||!i.text)return 0;for(var s=i.text,o=s.length,l=0;l<o;l++){var u=s[l];this.processCharacter(a+l,i,u,l)}return o}},{key:"hasNothingToRender",value:function(){return this.totalCharacterCount===0}},{key:"drawWebGL",value:function(e,a){var i=a.gl;this.totalCharacterCount!==0&&(this.isInstanced?i.drawArraysInstanced(e,0,this.VERTICES,this.totalCharacterCount):i.drawArrays(e,0,this.totalCharacterCount*this.VERTICES))}},{key:"reallocate",value:function(e){this.totalCharacterCount=e,e>this.bufferCapacity&&(this.bufferCapacity=Math.max(e,Math.ceil(this.bufferCapacity*1.5)||1e3),Ie(n,"reallocate",this)([this.bufferCapacity]))}}])})(ct);function Sd(){var r=`#version 300 es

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

`.concat(it,`
`).concat(xt,`
`).concat(Mt,`
`).concat(Io,`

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

  `).concat(ko,`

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
`);return r}var Ed=`#version 300 es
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
`;function wd(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:sn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=Sd(),c=(function(h){function g(){var v;ye(this,g);for(var _=arguments.length,m=new Array(_),f=0;f<_;f++)m[f]=arguments[f];return v=Fe(this,g,[].concat(m)),L(v,"totalCount",0),L(v,"bufferCapacity",0),v}return Ne(g,h),xe(g,[{key:"getDefinition",value:function(){var _=WebGL2RenderingContext,m=_.FLOAT,f=_.UNSIGNED_BYTE,b=_.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:Ed,METHOD:b,UNIFORMS:["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_labelPixelSnapping","u_pickingPadding","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth"],ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:m},{name:"a_id",size:4,type:f,normalized:!0},{name:"a_color",size:4,type:f,normalized:!0},{name:"a_labelWidth",size:1,type:m},{name:"a_labelHeight",size:1,type:m},{name:"a_textHeight",size:1,type:m},{name:"a_positionMode",size:1,type:m},{name:"a_labelAngle",size:1,type:m},{name:"a_padding",size:1,type:m}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:m}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processLabelBackground",value:function(_,m){var f=this.floats,b=this.ints,y=_*this.STRIDE;f[y++]=m.nodeIndex,b[y++]=m.id,f[y++]=m.color,f[y++]=m.labelWidth,f[y++]=m.labelHeight,f[y++]=m.textHeight,f[y++]=m.positionMode,f[y++]=m.labelAngle,f[y++]=m.padding}},{key:"setUniforms",value:function(_,m){var f=m.gl,b=m.uniformLocations;f.uniformMatrix3fv(b.u_matrix,!1,_.matrix),f.uniform1f(b.u_sizeRatio,_.sizeRatio),f.uniform1f(b.u_correctionRatio,_.correctionRatio),f.uniform1f(b.u_cameraAngle,_.cameraAngle),f.uniform2f(b.u_resolution,_.width*_.pixelRatio,_.height*_.pixelRatio),f.uniform1f(b.u_pixelRatio,_.pixelRatio),f.uniform1f(b.u_labelMargin,g.labelMargin),f.uniform1f(b.u_zoomLabelSizeRatio,1/u(_.zoomRatio)),f.uniform1f(b.u_labelPixelSnapping,_.labelPixelSnapping),f.uniform1f(b.u_pickingPadding,_.labelPickingPadding),f.uniform1i(b.u_nodeDataTexture,_.nodeDataTextureUnit),f.uniform1i(b.u_nodeDataTextureWidth,_.nodeDataTextureWidth),f.uniform1i(b.u_nodeFrameTexture,_.nodeFrameTextureUnit),f.uniform1i(b.u_nodeFrameTextureWidth,_.nodeFrameTextureWidth)}},{key:"hasNothingToRender",value:function(){return this.totalCount===0}},{key:"drawWebGL",value:function(_,m){var f=m.gl;this.totalCount!==0&&f.drawArraysInstanced(f.TRIANGLE_STRIP,0,this.VERTICES,this.totalCount)}},{key:"reallocate",value:function(_){this.totalCount=_,_>this.bufferCapacity&&(this.bufferCapacity=Math.max(_,Math.ceil(this.bufferCapacity*1.5)||10),Ie(g,"reallocate",this)([this.bufferCapacity]))}}])})(ct);return L(c,"labelMargin",l),new c(r,n,t)}var et={fontSize:64,buffer:8,radius:24,cutoff:.25,maxTextureSize:2048,debounceTimeout:100},Xt=2,en=1e20;function Ad(r,n,t,e,a){var i=r+a*4,s=document.createElement("canvas");s.width=i,s.height=i;var o=s.getContext("2d",{willReadFrequently:!0});return o.font="".concat(e," ").concat(t," ").concat(r,"px ").concat(n),o.textBaseline="alphabetic",o.textAlign="left",o.fillStyle="black",{ctx:o,canvasSize:i,gridOuter:new Float64Array(i*i),gridInner:new Float64Array(i*i),f:new Float64Array(i),z:new Float64Array(i+1),v:new Uint16Array(i)}}function Rd(r,n,t,e,a){var i=r.ctx,s=r.canvasSize,o=i.measureText(n),l=o.width,u=o.actualBoundingBoxAscent,d=o.actualBoundingBoxDescent,c=o.actualBoundingBoxLeft,h=o.actualBoundingBoxRight,g=Math.ceil(u),v=Math.ceil(c),_=Math.max(0,Math.min(s-t,Math.ceil(c)+Math.ceil(h))),m=Math.min(s-t,g+Math.ceil(d)),f=_+2*t,b=m+2*t,y=Math.max(f*b,0),p=new Uint8ClampedArray(y),x={data:p,width:f,height:b,glyphWidth:_,glyphHeight:m,glyphTop:g,glyphLeft:v,glyphAdvance:l};if(_===0||m===0)return x;var T=r.gridInner,w=r.gridOuter;i.clearRect(t,t,_,m),i.fillText(n,t+v,t+g);var A=i.getImageData(t,t,_,m);w.fill(en,0,y),T.fill(0,0,y);for(var C=0;C<m;C++)for(var R=0;R<_;R++){var G=A.data[4*(C*_+R)+3]/255;if(G!==0){var D=(C+t)*f+R+t;if(G===1)w[D]=0,T[D]=en;else{var S=.5-G;w[D]=S>0?S*S:0,T[D]=S<0?S*S:0}}}ai(w,0,0,f,b,f,r.f,r.v,r.z),ai(T,t,t,_,m,f,r.f,r.v,r.z);for(var z=0;z<y;z++){var M=Math.sqrt(w[z])-Math.sqrt(T[z]);p[z]=Math.round(255-255*(M/e+a))}return x}function ai(r,n,t,e,a,i,s,o,l){for(var u=n;u<n+e;u++)ii(r,t*i+u,i,a,s,o,l);for(var d=t;d<t+a;d++)ii(r,d*i+n,1,e,s,o,l)}function ii(r,n,t,e,a,i,s){i[0]=0,s[0]=-en,s[1]=en,a[0]=r[n];for(var o=1,l=0,u=0;o<e;o++){a[o]=r[n+o*t];var d=o*o;do{var c=i[l];u=(a[o]-a[c]+d-c*c)/(o-c)/2}while(u<=s[l]&&--l>-1);l++,i[l]=o,s[l]=u,s[l+1]=en}for(var h=0,g=0;h<e;h++){for(;s[g+1]<h;)g++;var v=i[g],_=h-v;r[n+h*t]=a[v]+_*_}}var Pt=(function(r){function n(){var t,e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};return ye(this,n),t=Fe(this,n),L(t,"fonts",new Map),L(t,"textures",[]),L(t,"cursor",{x:0,y:0,rowHeight:0,atlasIndex:0}),L(t,"pendingGlyphs",[]),L(t,"debounceTimer",null),t.options=K(K({},et),e),t.canvas=document.createElement("canvas"),t.canvas.width=t.options.maxTextureSize,t.canvas.height=t.options.maxTextureSize,t.ctx=t.canvas.getContext("2d",{willReadFrequently:!0}),t.measureCanvas=document.createElement("canvas"),t.measureCtx=t.measureCanvas.getContext("2d"),t.textures.push(t.ctx.getImageData(0,0,1,1)),t}return Ne(n,r),xe(n,[{key:"getFontKey",value:function(e){return"".concat(e.family,"-").concat(e.weight,"-").concat(e.style)}},{key:"registerFont",value:function(e){var a=this.getFontKey(e);if(this.fonts.has(a))return a;var i=Ad(this.options.fontSize,e.family,e.weight,e.style,this.options.buffer);return this.fonts.set(a,{descriptor:e,generator:i,glyphs:new Map}),a}},{key:"ensureGlyphs",value:function(e,a){var i=this.fonts.get(a);if(!i)throw new Error('Font "'.concat(a,'" is not registered. Call registerFont() first.'));var s=!1,o=$(e),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.codePointAt(0);d!==void 0&&(i.glyphs.has(d)||(this.pendingGlyphs.push({fontKey:a,charCode:d}),s=!0))}}catch(c){o.e(c)}finally{o.f()}s&&this.scheduleTextureGeneration()}},{key:"measureText",value:function(e,a){var i=this.fonts.get(a);if(!i)throw new Error('Font "'.concat(a,'" is not registered.'));var s=i.descriptor,o=s.family,l=s.weight,u=s.style;return this.measureCtx.font="".concat(u," ").concat(l," ").concat(this.options.fontSize,"px ").concat(o),this.measureCtx.measureText(e).width}},{key:"getGlyph",value:function(e,a){var i=this.fonts.get(a);if(i)return i.glyphs.get(e)}},{key:"getTextures",value:function(){return this.textures}},{key:"getFontCount",value:function(){return this.fonts.size}},{key:"getGlyphCount",value:function(){var e=0,a=$(this.fonts.values()),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;e+=s.glyphs.size}}catch(o){a.e(o)}finally{a.f()}return e}},{key:"hasPendingGlyphs",value:function(){return this.pendingGlyphs.length>0}},{key:"flush",value:function(){this.debounceTimer&&(clearTimeout(this.debounceTimer),this.debounceTimer=null),this.generateTextures()}},{key:"destroy",value:function(){this.debounceTimer&&clearTimeout(this.debounceTimer),this.fonts.clear(),this.textures=[],this.pendingGlyphs=[],this.removeAllListeners()}},{key:"scheduleTextureGeneration",value:function(){var e=this;this.debounceTimer===null&&(this.options.debounceTimeout===null?this.generateTextures():this.debounceTimer=setTimeout(function(){e.debounceTimer=null,e.generateTextures()},this.options.debounceTimeout))}},{key:"generateTextures",value:function(){if(this.pendingGlyphs.length!==0){var e=this.options,a=e.maxTextureSize,i=e.buffer,s=e.radius,o=e.cutoff,l=$(this.pendingGlyphs),u;try{for(l.s();!(u=l.n()).done;){var d=u.value,c=d.fontKey,h=d.charCode,g=this.fonts.get(c);if(!(!g||g.glyphs.has(h))){var v=String.fromCodePoint(h),_=Rd(g.generator,v,i,s,o),m=_.width,f=_.height;this.cursor.x+m+Xt>a&&(this.cursor.x=0,this.cursor.y+=this.cursor.rowHeight+Xt,this.cursor.rowHeight=0),this.cursor.y+f+Xt>a&&(this.finalizeCurrentTexture(),this.cursor={x:0,y:0,rowHeight:0,atlasIndex:this.cursor.atlasIndex+1},this.ctx.clearRect(0,0,a,a));for(var b=_.data,y=new Uint8ClampedArray(m*f*4),p=0;p<b.length;p++){var x=p*4;y[x]=255,y[x+1]=255,y[x+2]=255,y[x+3]=b[p]}var T=new ImageData(y,m,f);this.ctx.putImageData(T,this.cursor.x,this.cursor.y);var w={charCode:h,width:_.glyphWidth,height:_.glyphHeight,bearingX:-_.glyphLeft-i,bearingY:_.glyphTop+i,advance:_.glyphAdvance,atlasX:this.cursor.x,atlasY:this.cursor.y,atlasWidth:m,atlasHeight:f,atlasIndex:this.cursor.atlasIndex};g.glyphs.set(h,w),this.cursor.x+=m+Xt,this.cursor.rowHeight=Math.max(this.cursor.rowHeight,f)}}}catch(A){l.e(A)}finally{l.f()}this.finalizeCurrentTexture(),this.pendingGlyphs=[],this.emit(n.ATLAS_UPDATED_EVENT,{textures:this.textures,glyphCount:this.getGlyphCount()})}}},{key:"finalizeCurrentTexture",value:function(){var e=this.options.maxTextureSize,a=this.cursor.y>0||this.cursor.rowHeight>0,i=Math.min(e,Math.max(this.cursor.x,a?e:1)),s=Math.min(e,this.cursor.y+this.cursor.rowHeight+Xt),o=this.ctx.getImageData(0,0,i,s);this.cursor.atlasIndex>=this.textures.length?this.textures.push(o):this.textures[this.cursor.atlasIndex]=o}}])})(Br.EventEmitter);L(Pt,"ATLAS_UPDATED_EVENT","atlasUpdated");var Dd=et.fontSize;function Cd(){var r=`  // -------------------------------------------------------------------------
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
const float ATLAS_FONT_SIZE = `.concat(ke(Dd),`;

// ============================================================================
// Helper Functions
// ============================================================================

`).concat(it,`
`).concat(xt,`
`).concat(Mt,`
`).concat(Po,`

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
`);return n}function kd(){var r=`#version 300 es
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
`;return r}function Ld(){return["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_atlasSize","u_atlas","u_gamma","u_sdfBuffer","u_pixelRatio","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_zoomLabelSizeRatio","u_labelPixelSnapping"]}function Pd(){return{vertexShader:Cd(),fragmentShader:kd(),uniforms:Ld()}}function Id(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:sn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=Pd(),c=(function(h){function g(v,_,m){var f,b,y,p;if(ye(this,g),p=Fe(this,g,[v,_,m]),L(p,"atlasTexture",null),L(p,"atlasNeedsUpdate",!1),L(p,"labelGlyphCache",new Map),p.atlasFontSize=et.fontSize*Rr(),p.atlasManager=new Pt({fontSize:p.atlasFontSize}),p.gamma=.025,p.sdfBuffer=et.cutoff,p.atlasTexture=v.createTexture(),!p.atlasTexture)throw new Error("NodeLabelProgram: failed to create atlas texture");v.bindTexture(v.TEXTURE_2D,p.atlasTexture),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_WRAP_S,v.CLAMP_TO_EDGE),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_WRAP_T,v.CLAMP_TO_EDGE),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_MIN_FILTER,v.LINEAR),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_MAG_FILTER,v.LINEAR),v.bindTexture(v.TEXTURE_2D,null),p.atlasManager.on(Pt.ATLAS_UPDATED_EVENT,function(){p.atlasNeedsUpdate=!0});var x={family:((f=o.font)===null||f===void 0?void 0:f.family)||"sans-serif",weight:((b=o.font)===null||b===void 0?void 0:b.weight)||"normal",style:((y=o.font)===null||y===void 0?void 0:y.style)||"normal"};return p.defaultFontKey=p.atlasManager.registerFont(x),p}return Ne(g,h),xe(g,[{key:"getDefinition",value:function(){var _=WebGL2RenderingContext,m=_.FLOAT,f=_.UNSIGNED_BYTE,b=_.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d.vertexShader,FRAGMENT_SHADER_SOURCE:d.fragmentShader,METHOD:b,UNIFORMS:d.uniforms,ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:m},{name:"a_charOffset",size:2,type:m},{name:"a_charSize",size:2,type:m},{name:"a_texCoords",size:4,type:m},{name:"a_color",size:4,type:f,normalized:!0},{name:"a_margin",size:1,type:m},{name:"a_positionMode",size:1,type:m},{name:"a_labelWidth",size:1,type:m},{name:"a_labelHeight",size:1,type:m},{name:"a_verticalCenter",size:1,type:m},{name:"a_textHeight",size:1,type:m},{name:"a_labelAngle",size:1,type:m}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:m}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"prepareLabelGlyphs",value:function(_,m){if(m.hidden||!m.text){this.labelGlyphCache.delete(_);return}var f=m.text,b=m.fontKey||this.defaultFontKey;this.atlasManager.ensureGlyphs(f,b);var y=[],p=[],x=0,T=0,w=0,A=$(f),C;try{for(A.s();!(C=A.n()).done;){var R=C.value,G=R.codePointAt(0);if(G===void 0){y.push(void 0),p.push(x);continue}var D=this.atlasManager.getGlyph(G,b);y.push(D),p.push(x),D&&(x+=D.advance,T=Math.max(T,D.bearingY),w=Math.max(w,D.atlasHeight-D.bearingY))}}catch(S){A.e(S)}finally{A.f()}this.labelGlyphCache.set(_,{glyphs:y,xOffsets:p,totalWidth:x,totalHeight:T+w,verticalCenterOffset:(T-w)/2})}},{key:"processCharacter",value:function(_,m,f,b){var y=this.floats,p=this.STRIDE,x=_*p,T=this.labelGlyphCache.get(m.parentKey);if(!T||!T.glyphs[b]){for(var w=0;w<p;w++)y[x+w]=0;return}var A=T.glyphs[b],C=T.xOffsets[b],R=m.size/this.atlasFontSize,G=Je(m.color),D=x;y[D++]=m.nodeIndex,y[D++]=(C+A.bearingX)*R,y[D++]=-A.bearingY*R,y[D++]=A.atlasWidth*R,y[D++]=A.atlasHeight*R,y[D++]=A.atlasX,y[D++]=A.atlasY,y[D++]=A.atlasWidth,y[D++]=A.atlasHeight,y[D++]=G,y[D++]=m.margin,y[D++]=Jt[m.position],y[D++]=T.totalWidth*R,y[D++]=m.size,y[D++]=T.verticalCenterOffset*R,y[D++]=T.totalHeight*R,y[D++]=m.labelAngle}},{key:"processLabel",value:function(_,m,f){return this.prepareLabelGlyphs(_,f),Ie(g,"processLabel",this)([_,m,f])}},{key:"updateAtlasTexture",value:function(){if(this.atlasNeedsUpdate){var _=this.normalProgram.gl,m=this.atlasManager.getTextures();if(m.length!==0){var f=m[0];_.bindTexture(_.TEXTURE_2D,this.atlasTexture),_.texImage2D(_.TEXTURE_2D,0,_.RGBA,f.width,f.height,0,_.RGBA,_.UNSIGNED_BYTE,f.data),_.bindTexture(_.TEXTURE_2D,null),this.atlasNeedsUpdate=!1}}}},{key:"setUniforms",value:function(_,m){var f=m.gl,b=m.uniformLocations;f.uniformMatrix3fv(b.u_matrix,!1,_.matrix),f.uniform1f(b.u_sizeRatio,_.sizeRatio),f.uniform1f(b.u_correctionRatio,_.correctionRatio),f.uniform1f(b.u_cameraAngle,_.cameraAngle),f.uniform2f(b.u_resolution,_.width*_.pixelRatio,_.height*_.pixelRatio);var y=this.atlasManager.getTextures();y.length>0?f.uniform2f(b.u_atlasSize,y[0].width,y[0].height):f.uniform2f(b.u_atlasSize,1,1),f.activeTexture(f.TEXTURE0),f.bindTexture(f.TEXTURE_2D,this.atlasTexture),f.uniform1i(b.u_atlas,0),b.u_nodeDataTexture!==void 0&&f.uniform1i(b.u_nodeDataTexture,_.nodeDataTextureUnit),b.u_nodeDataTextureWidth!==void 0&&f.uniform1i(b.u_nodeDataTextureWidth,_.nodeDataTextureWidth),f.uniform1i(b.u_nodeFrameTexture,_.nodeFrameTextureUnit),f.uniform1i(b.u_nodeFrameTextureWidth,_.nodeFrameTextureWidth),f.uniform1f(b.u_gamma,this.gamma),f.uniform1f(b.u_sdfBuffer,this.sdfBuffer),f.uniform1f(b.u_pixelRatio,_.pixelRatio),f.uniform1f(b.u_zoomLabelSizeRatio,1/g.zoomToLabelSizeRatioFunction(_.zoomRatio)),f.uniform1f(b.u_labelPixelSnapping,_.labelPixelSnapping)}},{key:"renderProgram",value:function(_,m){this.updateAtlasTexture(),this.atlasManager.hasPendingGlyphs()&&(this.atlasManager.flush(),this.updateAtlasTexture()),Ie(g,"renderProgram",this)([_,m])}},{key:"registerFont",value:function(_){var m=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"normal",f=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"normal";return this.atlasManager.registerFont({family:_,weight:m,style:f})}},{key:"getAtlasManager",value:function(){return this.atlasManager}},{key:"measureLabel",value:function(_,m,f){var b=f||this.defaultFontKey;this.atlasManager.ensureGlyphs(_,b),this.atlasManager.hasPendingGlyphs()&&this.atlasManager.flush();var y=0,p=0,x=0,T=$(_),w;try{for(T.s();!(w=T.n()).done;){var A=w.value,C=A.codePointAt(0);if(C!==void 0){var R=this.atlasManager.getGlyph(C,b);R&&(y+=R.advance,p=Math.max(p,R.bearingY),x=Math.max(x,R.atlasHeight-R.bearingY))}}}catch(D){T.e(D)}finally{T.f()}var G=m/this.atlasFontSize;return{width:y*G,height:m,textHeight:(p+x)*G}}},{key:"ensureGlyphsReady",value:function(_,m){var f=m||this.defaultFontKey,b=$(_),y;try{for(b.s();!(y=b.n()).done;){var p=y.value;this.atlasManager.ensureGlyphs(p,f)}}catch(x){b.e(x)}finally{b.f()}this.atlasManager.flush()}},{key:"kill",value:function(){var _=this.normalProgram.gl;this.atlasTexture&&(_.deleteTexture(this.atlasTexture),this.atlasTexture=null),this.atlasManager.destroy(),this.labelGlyphCache.clear(),Ie(g,"kill",this)([])}}])})(Go);return L(c,"labelMargin",l),L(c,"zoomToLabelSizeRatioFunction",u),new c(r,n,t)}var Fd=`#version 300 es
precision highp float;

in float v_edgeDist;

// R32F target: only the .r channel is stored.
out vec4 fragColor;

void main() {
  fragColor = vec4(v_edgeDist, 0.0, 0.0, 0.0);
}
`;function Nd(r,n,t){var e=ta(r),a=ln(r).map(function(v){return"uniform ".concat(v.type," ").concat(v.name,";")}).join(`
`),i=id(r,t),s=i.code,o=i.multiShape,l=Wt(r,n),u=Object.keys(l.specs).map(function(v){return"float v_".concat(v,";")}).join(`
`),d=Lt(l,{varPrefix:"nodeAttr",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),c=d.fetchCode,h=d.varyingAssignments,g=`#version 300 es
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

`).concat(it,`
`).concat(xt,`
`).concat(e,`
`).concat(s,`
`).concat(Po,`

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
`);return g}var zo=(function(){function r(n,t){ye(this,r),L(this,"uniformLocations",{});var e=t.shapes,a=t.layers,i=t.shapeGlobalIds;if(e.length===0)throw new Error("NodeLabelFramePass: at least one shape must be provided");this.gl=n,this.shapeUniforms=ln(e),this.hasAttributeData=Object.keys(Wt(e,a).offsets).length>0,this.vertexShader=Qr(n,Nd(e,a,i)),this.fragmentShader=Jr(n,Fd),this.program=ea(n,[this.vertexShader,this.fragmentShader]);var s=["u_cameraAngle","u_nodeDataTexture","u_nodeDataTextureWidth","u_frameTextureWidth","u_frameTextureHeight","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode"].concat(oe(this.shapeUniforms.map(function(f){return f.name}))),o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;this.uniformLocations[u]=n.getUniformLocation(this.program,u)}}catch(f){o.e(f)}finally{o.f()}var d=r.FLOATS_PER_POINT*4;this.vao=n.createVertexArray(),this.buffer=n.createBuffer(),n.bindVertexArray(this.vao),n.bindBuffer(n.ARRAY_BUFFER,this.buffer);var c=$([["a_nodeIndex",0],["a_positionMode",4],["a_labelAngle",8]]),h;try{for(c.s();!(h=c.n()).done;){var g=De(h.value,2),v=g[0],_=g[1],m=n.getAttribLocation(this.program,v);m>=0&&(n.enableVertexAttribArray(m),n.vertexAttribPointer(m,1,n.FLOAT,!1,d,_))}}catch(f){c.e(f)}finally{c.f()}n.bindVertexArray(null)}return xe(r,[{key:"run",value:function(t,e,a,i,s){if(e!==0){var o=this.gl;o.useProgram(this.program),o.bindVertexArray(this.vao),o.bindBuffer(o.ARRAY_BUFFER,this.buffer),o.bufferData(o.ARRAY_BUFFER,t.subarray(0,e*r.FLOATS_PER_POINT),o.DYNAMIC_DRAW);var l=this.uniformLocations;o.uniform1f(l.u_cameraAngle,i.cameraAngle),o.uniform1i(l.u_nodeDataTexture,i.nodeDataTextureUnit),o.uniform1i(l.u_nodeDataTextureWidth,i.nodeDataTextureWidth),o.uniform1f(l.u_frameTextureWidth,a.getTextureWidth()),o.uniform1f(l.u_frameTextureHeight,a.getTextureHeight()),this.hasAttributeData&&s&&(s.bind(ut),l.u_layerAttributeTexture&&o.uniform1i(l.u_layerAttributeTexture,ut),l.u_layerAttributeTextureWidth&&o.uniform1i(l.u_layerAttributeTextureWidth,s.getTextureWidth()),l.u_layerAttributeTexelsPerNode&&o.uniform1i(l.u_layerAttributeTexelsPerNode,s.getTexelsPerItem()));var u=$(this.shapeUniforms),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;aa(o,this.uniformLocations[c.name],c)}}catch(h){u.e(h)}finally{u.f()}a.bindAsRenderTarget(),o.disable(o.BLEND),o.disable(o.DEPTH_TEST),o.drawArrays(o.POINTS,0,e),o.bindFramebuffer(o.FRAMEBUFFER,null),o.bindVertexArray(null)}}},{key:"kill",value:function(){var t=this.gl;t.deleteProgram(this.program),t.deleteShader(this.vertexShader),t.deleteShader(this.fragmentShader),t.deleteBuffer(this.buffer),t.deleteVertexArray(this.vao)}}])})();L(zo,"FLOATS_PER_POINT",3);function Gd(r,n,t,e,a){var i,s=e.label,o=s===void 0?{}:s,l=e.shapes;if(l.length===0)throw new Error("createNodeProgram: at least one shape must be provided in 'shapes'");var u={},d=[],c;l.forEach(function(w,A){var C=Ku(w);A===0&&(c=C),u[w.name]=A,d[A]=Rn(C)});var h=oe(e.layers),g=ri({shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0,antialias:a}),v=Id(r,null,t,{label:o}),_=Td(r,null,t,{shapes:l,layers:h,getAttributeTexture:function(){return T.getAttributeTexture()},label:o,shapeGlobalIds:l.length>1?d:void 0}),m=wd(r,n,t,{label:o}),f=e.labelAttachments&&Object.keys(e.labelAttachments).length>0?fd(r,null,t,{label:o}):null,b=new zo(r,{shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0}),y=Hn(l,h),p=$e(y),x=(i=(function(w){function A(C,R,G){var D;ye(this,A),D=Fe(this,A,[C,R,G]),L(D,"layerLifecycles",new Map),L(D,"layersNeedingRegeneration",new Set),L(D,"attrDescriptors",[]),D._pickingBuffer=R;var S=x.layerTextures.get(C);S||(S=new On(C,p),x.layerTextures.set(C,S)),D.layerAttributeTexture=S;var z=x.textureRefCounts.get(C)||0;x.textureRefCounts.set(C,z+1),D.packedAttributeData=new Float32Array(p.floatsPerItem),h.forEach(function(P,E){if(P.lifecycle){var I={gl:C,renderer:{refresh:function(){return G.refresh()}},getUniformLocation:function(V){return C.getUniformLocation(D.normalProgram.program,V)},requestShaderRegeneration:function(){D.layersNeedingRegeneration.add(E)},requestRefresh:function(){G.refresh()}},F=P.lifecycle(I);D.layerLifecycles.set(E,F)}}),D.layerLifecycles.forEach(function(P){var E;(E=P.init)===null||E===void 0||E.call(P)});var M=new Map;return D.layerLifecycles.forEach(function(P,E){P.getAttributeData&&M.set(E,P)}),D.attrDescriptors=Un(y,p,M),D}return Ne(A,w),xe(A,[{key:"getDefinition",value:function(){var R=WebGL2RenderingContext,G=R.FLOAT,D=R.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:g.vertexShader,FRAGMENT_SHADER_SOURCE:g.fragmentShader,METHOD:D,UNIFORMS:g.uniforms,ATTRIBUTES:g.attributes,CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:G}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"maybeRegenerateShaders",value:function(){var R=this;if(this.layersNeedingRegeneration.size!==0){h=h.map(function(E,I){if(R.layersNeedingRegeneration.has(I)){var F=R.layerLifecycles.get(I);if(F!=null&&F.regenerate){var B=F.regenerate();return K(K({},B),{},{lifecycle:E.lifecycle})}}return E}),this.layersNeedingRegeneration.clear(),g=ri({shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0,antialias:this.renderer.getSetting("antialiasNodes")});var G=this.normalProgram.gl,D=this.normalProgram,S=D.program,z=D.buffer,M=D.vertexShader,P=D.fragmentShader;G.deleteProgram(S),G.deleteBuffer(z),G.deleteShader(M),G.deleteShader(P),this.normalProgram=this.getProgramInfo("normal",G,g.vertexShader,g.fragmentShader,this._pickingBuffer)}}},{key:"getAttributeTexture",value:function(){return this.layerAttributeTexture}},{key:"uploadLayerTexture",value:function(){this.layerAttributeTexture.upload()}},{key:"process",value:function(R,G,D,S){var z=G*this.STRIDE;if(D.visibility==="hidden"){for(var M=z+this.STRIDE;z<M;z++)this.floats[z]=0;this.floats[G*this.STRIDE]=Fo;return}this.processVisibleItem(Pn(R),z,D,S)}},{key:"processVisibleItem",value:function(R,G,D,S){var z,M=this.floats,P=this.ints;if(M[G++]=S,P[G++]=R,M[G++]=(z=D.opacity)!==null&&z!==void 0?z:1,p.floatsPerItem!==0){var E=this.packedAttributeData;jn(this.attrDescriptors,D,E,D.color,this.layerLifecycles,0),this.layerAttributeTexture.updateAllAttributesAtRow(S,E)}}},{key:"setUniforms",value:function(R,G){var D=this,S=G.gl,z=G.uniformLocations;z.u_matrix&&S.uniformMatrix3fv(z.u_matrix,!1,R.matrix),z.u_sizeRatio&&S.uniform1f(z.u_sizeRatio,R.sizeRatio),z.u_correctionRatio&&S.uniform1f(z.u_correctionRatio,R.correctionRatio),z.u_pickingPadding&&S.uniform1f(z.u_pickingPadding,R.nodePickingPadding),z.u_cameraAngle&&S.uniform1f(z.u_cameraAngle,R.cameraAngle),z.u_nodeDataTexture&&S.uniform1i(z.u_nodeDataTexture,R.nodeDataTextureUnit),z.u_nodeDataTextureWidth&&S.uniform1i(z.u_nodeDataTextureWidth,R.nodeDataTextureWidth),z.u_layerAttributeTexture&&(this.layerAttributeTexture.bind(ut),S.uniform1i(z.u_layerAttributeTexture,ut)),z.u_layerAttributeTextureWidth&&S.uniform1i(z.u_layerAttributeTextureWidth,this.layerAttributeTexture.getTextureWidth()),z.u_layerAttributeTexelsPerNode&&S.uniform1i(z.u_layerAttributeTexelsPerNode,this.layerAttributeTexture.getTexelsPerItem()),l.forEach(function(M){M.uniforms.forEach(function(P){D.setTypedUniform(P,G)})}),h.forEach(function(M){M.uniforms.forEach(function(P){D.setTypedUniform(P,G)})})}},{key:"render",value:function(R,G,D){this.maybeRegenerateShaders(),Ie(A,"render",this)([R,G,D])}},{key:"renderProgram",value:function(R,G){var D=G.gl,S=G.program;D.useProgram(S),G===this.normalProgram&&this.layerLifecycles.forEach(function(z){var M;(M=z.beforeRender)===null||M===void 0||M.call(z)}),Ie(A,"renderProgram",this)([R,G])}},{key:"kill",value:function(){this.layerLifecycles.forEach(function(D){var S;(S=D.kill)===null||S===void 0||S.call(D)}),this.layerLifecycles.clear();var R=this.normalProgram.gl,G=(x.textureRefCounts.get(R)||1)-1;G<=0?(this.layerAttributeTexture.kill(),x.layerTextures.delete(R),x.textureRefCounts.delete(R)):x.textureRefCounts.set(R,G),Ie(A,"kill",this)([])}}])})(ct),L(i,"layerTextures",new WeakMap),L(i,"textureRefCounts",new WeakMap),i),T=new x(r,null,t);return{nodeProgram:T,labelProgram:v,backdropProgram:_,labelBackgroundProgram:m,attachmentProgram:f,framePass:b,shapeSlug:c,shapeNameToIndex:l.length>1?u:void 0,shapeGlobalIds:l.length>1?d:void 0}}var dt=6;function un(r){var n=r.offsets,t=r.specs,e=r.floatsPerItem,a=Object.keys(n);if(a.length===0||e===0)return{uniformDeclarations:"",uniformNames:[],vertexVaryingDeclarations:"",fragmentVaryingDeclarations:"",fetchCode:"",varyingAssignments:""};var i=`
uniform sampler2D u_edgeAttributeTexture;
uniform int u_edgeAttributeTextureWidth;
uniform int u_edgeAttributeTexelsPerEdge;`,s=["u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"],o=a.map(function(g){var v=t[g].size===1?"float":"vec".concat(t[g].size);return"".concat(v," v_").concat(g,";")}),l=o.map(function(g){return"out ".concat(g)}).join(`
`),u=o.map(function(g){return"in ".concat(g)}).join(`
`),d=Lt(r,{varPrefix:"attr",baseTexelExpr:"edgeIdx * u_edgeAttributeTexelsPerEdge",textureWidthUniform:"u_edgeAttributeTextureWidth",textureSamplerUniform:"u_edgeAttributeTexture"}),c=d.fetchCode,h=d.varyingAssignments;return{uniformDeclarations:i,uniformNames:s,vertexVaryingDeclarations:l,fragmentVaryingDeclarations:u,fetchCode:c,varyingAssignments:h}}function zd(r){return`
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
`)}function Md(r){return`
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
`)}function Mo(r){return`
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
`)}function Wd(r){return`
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
`)}function Bd(r){return`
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
`)}function Od(r){return`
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
`)}function Ud(r){return`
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
`)}function bn(r,n){var t=new RegExp("\\b(float|vec[234]|void|int|bool)\\s+".concat(n,"\\s*\\("));return t.test(r)}function Wo(r,n){var t=[];return bn(n,"path_".concat(r,"_length"))||t.push(Wd(r)),bn(n,"path_".concat(r,"_closest_t"))||t.push(Bd(r)),bn(n,"path_".concat(r,"_distance"))||t.push(Od(r)),bn(n,"path_".concat(r,"_t_at_distance"))||t.push(Ud(r)),t.length>0?`
// ============================================================================
// Auto-generated fallback functions (path only provided position)
// ============================================================================
`.concat(t.join(`
`)):""}function Bo(r){var n,t,e,a=r.paths,i=r.layers,s=(n=r.extremities)!==null&&n!==void 0?n:[];if(a.length===0)throw new Error("At least one path is required in 'paths'");if(i.length===0)throw new Error("At least one layer is required in 'layers'");var o=(t=r.defaultHead)!==null&&t!==void 0?t:"none",l=(e=r.defaultTail)!==null&&e!==void 0?e:"none";return{paths:a,extremities:s,layers:i,path:a[0],layer:i[0],defaultHead:o,defaultTail:l}}var Oo=WebGL2RenderingContext,tn=Oo.FLOAT,oi=Oo.UNSIGNED_BYTE;function jd(r,n,t){var e=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"]),a=new Set(e);return r.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),n.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),t.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),Array.from(a)}function oa(r){var n=new Set,t=[],e=$(r),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;n.has(i.name)||(n.add(i.name),t.push("// Path: ".concat(i.name)),t.push(i.glsl),t.push(Mo(i.name)),t.push(Wo(i.name,i.glsl)))}}catch(s){e.e(s)}finally{e.f()}return t.join(`

`)}function Hd(r){var n=[],t=$(r),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.push("// Extremity: ".concat(a.name)),n.push(a.glsl)}}catch(i){t.e(i)}finally{t.f()}return n.join(`

`)}var $d=[{queryName:"queryPathPosition",pathFunc:"position",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathTangent",pathFunc:"tangent",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathNormal",pathFunc:"normal",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathLength",pathFunc:"length",returnType:"float",params:"vec2 source, vec2 target",args:"source, target"},{queryName:"queryPathClosestT",pathFunc:"closest_t",returnType:"float",params:"vec2 p, vec2 source, vec2 target",args:"p, source, target"}];function Vd(r,n){var t=n.queryName,e=n.pathFunc,a=n.returnType,i=n.params,s=n.args;if(r.length===1)return"".concat(a," ").concat(t,"(int pathId, ").concat(i,`) {
  return path_`).concat(r[0].name,"_").concat(e,"(").concat(s,`);
}`);var o=r.map(function(l,u){return"    case ".concat(u,": return path_").concat(l.name,"_").concat(e,"(").concat(s,");")}).join(`
`);return"".concat(a," ").concat(t,"(int pathId, ").concat(i,`) {
  switch (pathId) {
`).concat(o,`
    default: return path_`).concat(r[0].name,"_").concat(e,"(").concat(s,`);
  }
}`)}function sa(r){return $d.map(function(n){return Vd(r,n)}).join(`

`)}function qd(r){if(r.length===1)return`float queryExtremitySDF(int extremityId, vec2 uv, float lengthRatio, float widthRatio) {
  return extremity_`.concat(r[0].name,`(uv, lengthRatio, widthRatio);
}`);var n=r.map(function(t,e){return"    case ".concat(e,": return extremity_").concat(t.name,"(uv, lengthRatio, widthRatio);")}).join(`
`);return`float queryExtremitySDF(int extremityId, vec2 uv, float lengthRatio, float widthRatio) {
  switch (extremityId) {
`.concat(n,`
    default: return extremity_`).concat(r[0].name,`(uv, lengthRatio, widthRatio);
  }
}`)}function Xd(r){var n=[],t=$(r),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.push(zd(a.name)),n.push(Md(a.name))}}catch(o){t.e(o)}finally{t.f()}if(r.length===1)n.push(`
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

`)}function Yd(r,n,t,e,a){var i=$e([].concat(oe(r),oe(t))),s=un(i),o=Wt(e,a),l=Object.keys(o.offsets),u=function(w){var A=o.specs[w].size;return A===1?"float":"vec".concat(A)},d=l.map(function(T){return"".concat(u(T)," v_source_").concat(T,`;
`).concat(u(T)," v_target_").concat(T,";")}).join(`
`),c=Lt(o,{varPrefix:"srcNodeAttr",baseTexelExpr:"srcIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture",outputPrefix:"v_source_"}),h=Lt(o,{varPrefix:"tgtNodeAttr",baseTexelExpr:"tgtIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture",outputPrefix:"v_target_"}),g=l.map(function(T){return"".concat(u(T)," g_").concat(T,";")}).join(`
`),v=l.map(function(T){return"  g_".concat(T," = v_source_").concat(T,";")}).join(`
`),_=l.map(function(T){return"  g_".concat(T," = v_target_").concat(T,";")}).join(`
`),m=new Set,f=[],b=function(w){m.has(w.name)||(m.add(w.name),f.push("uniform ".concat(w.type," ").concat(w.name,";")))};r.forEach(function(T){return T.uniforms.forEach(b)}),n.forEach(function(T){return T.uniforms.forEach(b)});var y=n.map(function(T){return ke(T.widthFactor)}).join(", "),p=Math.max.apply(Math,oe(r.map(function(T){return T.minBodyLengthRatio||0}))),x=`#version 300 es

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
const float EXTREMITY_WIDTH_FACTORS[`).concat(n.length,"] = float[](").concat(y,`);

// Node-data fetch helpers (geometry texel + rotation-flags texel)
`).concat(it,`
`).concat(xt,`

// Shape SDFs for node boundary clamping
`).concat(Zu(),`
`).concat(Qu(new Set(l)),`

// Path functions
`).concat(oa(r),`
`).concat(sa(r),`
`).concat(Xd(r),`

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
  float minBodyLengthRatio = `).concat(ke(p),`;

  // Thickness in WebGL units (needed to compute clamping margin and extremity lengths)
  float pixelsThickness = max(a_thickness, u_minEdgeThickness * u_sizeRatio);
  float webGLThickness = pixelsThickness * u_correctionRatio / u_sizeRatio;

  // SDF clamping: find where the edge body meets the node boundaries. Always
  // searched (ungated) so labels get a true boundary clamp; the body re-applies
  // its extremity gating in-shader.
`).concat(v,`
  float tStart = queryFindSourceClampT(pathId, a_source, a_sourceSize, int(a_sourceShapeId), a_sourceRotateAlign, a_target, 0.0);
`).concat(_,`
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
`).concat(v,`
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
`).concat(_,`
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
`);return x}var yn=0,si=1,xn=2;function Kd(r,n,t){var e=[];t&&(e.push([yn,0,-1],[yn,0,1]),e.push([yn,1,-1],[yn,1,1]));for(var a=0;a<=r;a++){var i=a/r;e.push([si,i,-1],[si,i,1])}return n&&(e.push([xn,0,-1],[xn,0,1]),e.push([xn,1,-1],[xn,1,1])),{data:e,attributes:[{name:"a_zone",size:1,type:tn},{name:"a_zoneT",size:1,type:tn},{name:"a_side",size:1,type:tn}],verticesPerEdge:e.length}}function Zd(r,n,t,e){var a=$e([].concat(oe(r),oe(t))),i=un(a),s=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding","u_nodeDataTexture"]),o=new Set,l=[],u=function(f){!s.has(f.name)&&!o.has(f.name)&&(o.add(f.name),l.push("uniform ".concat(f.type," ").concat(f.name,";")))};r.forEach(function(m){return m.uniforms.forEach(u)}),n.forEach(function(m){return m.uniforms.forEach(u)}),t.forEach(function(m){return m.uniforms.forEach(u)});var d=e.map(function(m){var f=m.size===1?"float":"vec".concat(m.size);return"in ".concat(f," ").concat(m.name,";")}).join(`
`),c=n.map(function(m){return ke(m.widthFactor)}).join(", "),h=Math.max.apply(Math,oe(r.map(function(m){return m.minBodyLengthRatio||0}))),g=t.some(function(m){return m.needsNodeColors}),v=r.some(function(m){return m.needsNodeSize}),_=`#version 300 es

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
`).concat(v?`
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
`).concat(oa(r),`

// Path selector functions
`).concat(sa(r),`

// Node-data fetch helper (geometry texel of the two-texel node stride)
`).concat(it,`
`).concat(g?ad:"",`
// Per-edge clamp from the frame-pass (tStart, tEnd, straightenFactor, pathLength)
`).concat(Mt,`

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
`).concat(v?`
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
  float minBodyLengthRatio = `).concat(ke(h),`;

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
`);return _}function Qd(r,n,t,e){var a=$e([].concat(oe(r),oe(t))),i=un(a),s=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding"]),o=new Set,l=[],u=function(b){!s.has(b.name)&&!o.has(b.name)&&(o.add(b.name),l.push("uniform ".concat(b.type," ").concat(b.name,";")))};r.forEach(function(f){return f.uniforms.forEach(u)}),n.forEach(function(f){return f.uniforms.forEach(u)}),t.forEach(function(f){return f.uniforms.forEach(u)});var d=n.map(function(f){var b;return ke((b=f.baseRatio)!==null&&b!==void 0?b:.5)}).join(", "),c=function(b){var y,p;return n.length>1?"EXTREMITY_BASE_RATIOS[".concat(b,"]"):ke((y=(p=n[0])===null||p===void 0?void 0:p.baseRatio)!==null&&y!==void 0?y:.5)},h=n.some(function(f){return lt(f.length)?!0:f.length>0}),g=t.some(function(f){return f.needsNodeColors}),v=r.some(function(f){return f.needsNodeSize}),_=t.map(function(f,b){return"  // Layer ".concat(b+1,": ").concat(f.name,`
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
`.concat(v?`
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
`).concat(oa(r),`

// Path selector functions
`).concat(sa(r),`

// All extremity functions
`).concat(Hd(n),`

// Extremity SDF selector (shared pool for head/tail)
`).concat(qd(n),`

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

`).concat(_,`

    // Mix with transparent to fade both color AND alpha (pre-multiplied alpha for correct blending)
    fragColor = mix(vec4(0.0), color, alpha);
  #endif
}
`);return m}function Jd(r,n,t){var e=lt(n.length)?!0:n.length>0,a=lt(t.length)?!0:t.length>0;if(r.generateConstantData){var i=r.generateConstantData();return{data:i.data,attributes:i.attributes,verticesPerEdge:i.verticesPerEdge}}return Kd(r.segments,e,a)}function li(r){var n,t=Bo(r),e=t.paths,a=t.extremities,i=t.layers,s=(n=r.antialias)!==null&&n!==void 0?n:!0,o=new Map,l=new Map,u=new Map,d=$(e),c;try{for(d.s();!(c=d.n()).done;){var h=c.value,g=$(a),v;try{for(g.s();!(v=g.n()).done;){var _=v.value,m=$(a),f;try{for(m.s();!(f=m.n()).done;){var b=f.value,y="".concat(h.name,":").concat(_.name,":").concat(b.name),p=Jd(h,_,b);o.set(y,p.verticesPerEdge),l.set(y,p.data);var x=$(p.attributes),T;try{for(x.s();!(T=x.n()).done;){var w=T.value;u.has(w.name)||u.set(w.name,w)}}catch(q){x.e(q)}finally{x.f()}}}catch(q){m.e(q)}finally{m.f()}}}catch(q){g.e(q)}finally{g.f()}}}catch(q){d.e(q)}finally{d.f()}var A=Array.from(u.values()),C={};A.forEach(function(q,X){C[q.name]=X});var R=0,G="",D=$(o),S;try{for(D.s();!(S=D.n()).done;){var z=De(S.value,2),M=z[0],P=z[1];P>R&&(R=P,G=M)}}catch(q){D.e(q)}finally{D.f()}var E=l.get(G)||[],I=G.split(":"),F=De(I,1),B=F[0],V=e.find(function(q){return q.name===B}),H=[];V!=null&&V.generateConstantData?H=V.generateConstantData().attributes:H=[{name:"a_zone"},{name:"a_zoneT"},{name:"a_side"}];var N=E.map(function(q){var X=new Array(A.length).fill(0);return H.forEach(function(se,le){var Ae=C[se.name];Ae!==void 0&&le<q.length&&(X[Ae]=q[le])}),X});return{vertexShader:Zd(e,a,i,A),fragmentShader:Qd(e,a,i,s),uniforms:jd(e,a,i),attributes:ec(),verticesPerEdge:R,constantData:N,constantAttributes:A,vertexCountsPerCombination:o,constantDataPerCombination:l}}function ec(r,n,t){return[{name:"a_edgeIndex",size:1,type:tn},{name:"a_color",size:4,type:oi,normalized:!0},{name:"a_id",size:4,type:oi,normalized:!0},{name:"a_opacity",size:1,type:tn}]}var tc=`#version 300 es
precision highp float;

in vec4 v_clamp;

// RGBA32F target: stores (tStart, tEnd, straightenFactor, pathLength).
out vec4 fragColor;

void main() {
  fragColor = v_clamp;
}
`,nc=(function(){function r(n,t){ye(this,r),L(this,"uniformLocations",{});var e=t.paths,a=t.extremities,i=t.layers,s=t.nodeShapes,o=t.nodeLayers;this.gl=n,this.hasAttributeData=$e([].concat(oe(e),oe(i))).floatsPerItem>0,this.hasNodeAttributeData=Object.keys(Wt(s,o).offsets).length>0,this.vertexShader=Qr(n,Yd(e,a,i,s,o)),this.fragmentShader=Jr(n,tc),this.program=ea(n,[this.vertexShader,this.fragmentShader]);var l=new Set;this.customUniforms=[];for(var u=0,d=[].concat(oe(e),oe(a));u<d.length;u++){var c=d[u],h=$(c.uniforms),g;try{for(h.s();!(g=h.n()).done;){var v=g.value;l.has(v.name)||(l.add(v.name),this.customUniforms.push(v))}}catch(y){h.e(y)}finally{h.f()}}var _=["u_sizeRatio","u_correctionRatio","u_cameraAngle","u_minEdgeThickness","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode","u_frameTextureWidth","u_frameTextureHeight"].concat(oe(this.customUniforms.map(function(y){return y.name}))),m=$(_),f;try{for(m.s();!(f=m.n()).done;){var b=f.value;this.uniformLocations[b]=n.getUniformLocation(this.program,b)}}catch(y){m.e(y)}finally{m.f()}this.vao=n.createVertexArray()}return xe(r,[{key:"run",value:function(t,e,a,i,s){if(a!==0){var o=this.gl,l=this.uniformLocations;o.useProgram(this.program),o.bindVertexArray(this.vao),l.u_sizeRatio&&o.uniform1f(l.u_sizeRatio,t.sizeRatio),l.u_correctionRatio&&o.uniform1f(l.u_correctionRatio,t.correctionRatio),l.u_cameraAngle&&o.uniform1f(l.u_cameraAngle,t.cameraAngle),l.u_minEdgeThickness&&o.uniform1f(l.u_minEdgeThickness,t.minEdgeThickness),l.u_nodeDataTexture&&o.uniform1i(l.u_nodeDataTexture,t.nodeDataTextureUnit),l.u_nodeDataTextureWidth&&o.uniform1i(l.u_nodeDataTextureWidth,t.nodeDataTextureWidth),l.u_edgeDataTexture&&o.uniform1i(l.u_edgeDataTexture,t.edgeDataTextureUnit),l.u_edgeDataTextureWidth&&o.uniform1i(l.u_edgeDataTextureWidth,t.edgeDataTextureWidth),l.u_frameTextureWidth&&o.uniform1f(l.u_frameTextureWidth,e.getTextureWidth()),l.u_frameTextureHeight&&o.uniform1f(l.u_frameTextureHeight,e.getTextureHeight()),this.hasAttributeData&&i&&(i.bind(dt),l.u_edgeAttributeTexture&&o.uniform1i(l.u_edgeAttributeTexture,dt),l.u_edgeAttributeTextureWidth&&o.uniform1i(l.u_edgeAttributeTextureWidth,i.getTextureWidth()),l.u_edgeAttributeTexelsPerEdge&&o.uniform1i(l.u_edgeAttributeTexelsPerEdge,i.getTexelsPerItem())),this.hasNodeAttributeData&&s&&(s.bind(ut),l.u_layerAttributeTexture&&o.uniform1i(l.u_layerAttributeTexture,ut),l.u_layerAttributeTextureWidth&&o.uniform1i(l.u_layerAttributeTextureWidth,s.getTextureWidth()),l.u_layerAttributeTexelsPerNode&&o.uniform1i(l.u_layerAttributeTexelsPerNode,s.getTexelsPerItem()));var u=$(this.customUniforms),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;aa(o,this.uniformLocations[c.name],c)}}catch(h){u.e(h)}finally{u.f()}e.bindAsRenderTarget(),o.disable(o.BLEND),o.disable(o.DEPTH_TEST),o.drawArrays(o.POINTS,0,a),o.bindFramebuffer(o.FRAMEBUFFER,null),o.bindVertexArray(null)}}},{key:"kill",value:function(){var t=this.gl;t.deleteProgram(this.program),t.deleteShader(this.vertexShader),t.deleteShader(this.fragmentShader),t.deleteVertexArray(this.vao)}}])})();function Yt(r,n,t,e,a,i){if(r.length===1)return"".concat(e," ").concat(n,"(int pathId, ").concat(a,`) {
  return path_`).concat(r[0].name,"_").concat(t,"(").concat(i,`);
}`);var s=r.map(function(o,l){return"    case ".concat(l,": return path_").concat(o.name,"_").concat(t,"(").concat(i,");")}).join(`
`);return"".concat(e," ").concat(n,"(int pathId, ").concat(a,`) {
  switch (pathId) {
`).concat(s,`
    default: return path_`).concat(r[0].name,"_").concat(t,"(").concat(i,`);
  }
}`)}var rc=`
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
`;function ac(r,n){var t=ke(r),e=ke(n);return`
float computeEdgeLabelAlpha(float bodyLength, float textWidthWebGL) {
  float ratio = textWidthWebGL > 0.0001 ? min(bodyLength / textWidthWebGL, 1.0) : 1.0;
  if (ratio < `.concat(t,`) return 0.0;
  if (ratio < `).concat(e,") return (ratio - ").concat(t,") / (").concat(e," - ").concat(t,`);
  return 1.0;
}
`)}var ic=`
float computeEdgeLabelScreenDir(int pathId, float t, vec2 source, vec2 target, mat3 matrix) {
  vec2 tangent = queryPathTangent(pathId, t, source, target);
  return (matrix * vec3(tangent, 0.0)).x < 0.0 ? -1.0 : 1.0;
}
`,oc=`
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
`;function Uo(r){var n=r.paths,t=r.minVisibilityThreshold,e=r.fullVisibilityThreshold,a=n.some(function(o){return o.hasSharpCorners}),i=n.map(function(o){return"// --- Path: ".concat(o.name,` ---
`).concat(o.glsl,`

// Tangent/normal functions: analytical if provided, otherwise numerical
`).concat(o.analyticalTangentGlsl||Mo(o.name),`

// Auto-generated fallbacks for any missing path functions
`).concat(Wo(o.name,o.glsl),`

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

`.concat(it,`
`).concat(Mt,`

// ============================================================================
// Path Functions (one block per path)
// ============================================================================

`).concat(i,`

// ============================================================================
// Path Query Selectors (dispatch by pathId)
// ============================================================================

`).concat(Yt(n,"queryPathPosition","position","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(Yt(n,"queryPathTangent","tangent","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(Yt(n,"queryPathNormal","normal","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(Yt(n,"queryPathLength","length","float","vec2 source, vec2 target","source, target"),`

`).concat(Yt(n,"queryPathTAtDistance","t_at_distance","float","float dist, vec2 source, vec2 target","dist, source, target"),`

`).concat(s,`

// ============================================================================
// Shared helpers (body bounds, alpha ramp, screen direction, perpendicular offset)
// ============================================================================

`).concat(rc,`
`).concat(ac(t,e),`
`).concat(ic,`
`).concat(oc,`
`)}var sc=et.fontSize,lc=new Map,jo=24,ui=(jo+1)*2;function uc(r){var n=r.paths,t=r.fontSizeMode,e=r.headLengthRatio,a=r.tailLengthRatio,i=r.minVisibilityThreshold,s=r.fullVisibilityThreshold,o=r.keepUpright,l=t==="scaled",u=zt(),d=$e([].concat(oe(n),[u])),c=un(d),h=`#version 300 es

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

const float ATLAS_FONT_SIZE = `).concat(ke(sc),`;
const float HEAD_RATIO = `).concat(ke(e),`;
const float TAIL_RATIO = `).concat(ke(a),`;
const int RIBBON_SEGMENTS = `).concat(jo,`;

// Path attribute varyings (declared as plain locals since this shader has no FS inputs for them)
`).concat(c.vertexVaryingDeclarations.replace(/out /g,""),`

// Node size variables used by some path functions (self-loops, etc.)
float v_sourceNodeSize;
float v_targetNodeSize;

// Shared preamble: shape SDFs, path functions + selectors, clamp, helpers.
`).concat(Uo({paths:n,minVisibilityThreshold:i,fullVisibilityThreshold:s}),`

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
`);return h}var dc=`#version 300 es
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
`;function cc(r,n,t,e){var a=e.shaderConfig,i=a.paths,s=a.fontSizeMode;if(i.length===0)throw new Error("createEdgeLabelBackgroundProgram: shaderConfig must declare at least one path");var o=zt(),l=$e([].concat(oe(i),[o])),u=Un([].concat(oe(i),[o]),l),d=uc(a),c=(function(h){function g(v,_,m){var f;return ye(this,g),f=Fe(this,g,[v,_,m]),L(f,"totalCount",0),L(f,"bufferCapacity",0),L(f,"edgeAttributeTexture",null),f.edgeAttributeTexture=new On(v,l),f.packedAttributeData=new Float32Array(l.floatsPerItem),f}return Ne(g,h),xe(g,[{key:"getDefinition",value:function(){for(var _=WebGL2RenderingContext,m=_.FLOAT,f=_.UNSIGNED_BYTE,b=_.TRIANGLE_STRIP,y=[],p=0;p<ui;p++)y.push([p]);var x=["u_matrix","u_sizeRatio","u_correctionRatio","u_pixelRatio","u_cameraAngle","u_resolution","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth"];return s==="scaled"&&x.push("u_zoomSizeRatio"),l.floatsPerItem>0&&x.push("u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"),{VERTICES:ui,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:dc,METHOD:b,UNIFORMS:x,ATTRIBUTES:[{name:"a_edgeIndex",size:1,type:m},{name:"a_edgeAttrIndex",size:1,type:m},{name:"a_baseFontSize",size:1,type:m},{name:"a_totalTextWidth",size:1,type:m},{name:"a_positionMode",size:1,type:m},{name:"a_margin",size:1,type:m},{name:"a_padding",size:1,type:m},{name:"a_color",size:4,type:f,normalized:!0},{name:"a_id",size:4,type:f,normalized:!0}],CONSTANT_ATTRIBUTES:[{name:"a_vertexIndex",size:1,type:m}],CONSTANT_DATA:y}}},{key:"processEdgeLabelBackground",value:function(_,m,f){var b=0;if(this.edgeAttributeTexture&&l.floatsPerItem>0){b=this.edgeAttributeTexture.allocate(m);var y=this.packedAttributeData;jn(u,f.edgeAttributes,y,"",lc,0),this.edgeAttributeTexture.updateAllAttributes(m,y)}var p=this.floats,x=this.ints,T=_*this.STRIDE;p[T++]=f.edgeIndex,p[T++]=b,p[T++]=f.baseFontSize,p[T++]=f.totalTextWidth,p[T++]=f.positionMode,p[T++]=f.margin,p[T++]=f.padding,p[T++]=f.color,x[T++]=f.id}},{key:"setUniforms",value:function(_,m){var f=m.gl,b=m.uniformLocations;if(f.uniformMatrix3fv(b.u_matrix,!1,_.matrix),f.uniform1f(b.u_sizeRatio,_.sizeRatio),f.uniform1f(b.u_correctionRatio,_.correctionRatio),f.uniform1f(b.u_pixelRatio,_.pixelRatio),f.uniform1f(b.u_cameraAngle,_.cameraAngle),f.uniform2f(b.u_resolution,_.width,_.height),b.u_nodeDataTexture!==void 0&&f.uniform1i(b.u_nodeDataTexture,_.nodeDataTextureUnit),b.u_nodeDataTextureWidth!==void 0&&f.uniform1i(b.u_nodeDataTextureWidth,_.nodeDataTextureWidth),b.u_edgeDataTexture!==void 0&&f.uniform1i(b.u_edgeDataTexture,_.edgeDataTextureUnit),b.u_edgeDataTextureWidth!==void 0&&f.uniform1i(b.u_edgeDataTextureWidth,_.edgeDataTextureWidth),b.u_edgeFrameTexture!==void 0&&f.uniform1i(b.u_edgeFrameTexture,_.edgeFrameTextureUnit),b.u_edgeFrameTextureWidth!==void 0&&f.uniform1i(b.u_edgeFrameTextureWidth,_.edgeFrameTextureWidth),s==="scaled"&&b.u_zoomSizeRatio!==void 0){var y=this.renderer.getSetting("zoomToSizeRatioFunction");f.uniform1f(b.u_zoomSizeRatio,1/y(_.zoomRatio))}this.edgeAttributeTexture&&l.floatsPerItem>0&&b.u_edgeAttributeTexture!==void 0&&(this.edgeAttributeTexture.bind(dt),f.uniform1i(b.u_edgeAttributeTexture,dt),f.uniform1i(b.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),f.uniform1i(b.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem()))}},{key:"renderProgram",value:function(_,m){this.edgeAttributeTexture&&l.floatsPerItem>0&&this.edgeAttributeTexture.upload(),Ie(g,"renderProgram",this)([_,m])}},{key:"kill",value:function(){this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),Ie(g,"kill",this)([])}},{key:"drawWebGL",value:function(_,m){var f=m.gl;this.totalCount!==0&&f.drawArraysInstanced(f.TRIANGLE_STRIP,0,this.VERTICES,this.totalCount)}},{key:"reallocate",value:function(_){this.totalCount=_,_>this.bufferCapacity&&(this.bufferCapacity=Math.max(_,Math.ceil(this.bufferCapacity*1.5)||10),Ie(g,"reallocate",this)([this.bufferCapacity]))}}])})(ct);return new c(r,n,t)}function Ho(r){var n,t,e,a,i,s;return{paths:r.paths,headLengthRatio:(n=r.headLengthRatio)!==null&&n!==void 0?n:0,tailLengthRatio:(t=r.tailLengthRatio)!==null&&t!==void 0?t:0,fontSizeMode:(e=r.fontSizeMode)!==null&&e!==void 0?e:"fixed",minVisibilityThreshold:(a=r.minVisibilityThreshold)!==null&&a!==void 0?a:.7,fullVisibilityThreshold:(i=r.fullVisibilityThreshold)!==null&&i!==void 0?i:.8,keepUpright:(s=r.keepUpright)!==null&&s!==void 0?s:!0}}var hc=et.fontSize,fc=17/64;function gc(r){var n=r.paths,t=r.hasBorder,e=t===void 0?!1:t,a=r.fontSizeMode,i=a===void 0?"fixed":a,s=r.minVisibilityThreshold,o=s===void 0?.5:s,l=r.fullVisibilityThreshold,u=l===void 0?.6:l,d=r.keepUpright,c=d===void 0?!0:d,h=i==="scaled",g=n.some(function(b){return b.hasSharpCorners}),v=zt(),_=$e([].concat(oe(n),[v])),m=un(_),f=`#version 300 es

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
const float ATLAS_FONT_SIZE = `).concat(ke(hc),`;  // Base font size used in SDF atlas
const float VERTICAL_CENTER_RATIO = `).concat(ke(fc),`;  // Baseline to visual center ratio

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
`).concat(Uo({paths:n,minVisibilityThreshold:o,fullVisibilityThreshold:u}),`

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
`);return f}function vc(){var r=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},n=r.hasBorder,t=n===void 0?!1:n,e=`#version 300 es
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
`);return e}function pc(r){var n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:!1,t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"fixed",e=["u_matrix","u_sizeRatio","u_correctionRatio","u_pixelRatio","u_cameraAngle","u_sdfBufferPixels","u_resolution","u_atlasSize","u_atlas","u_gamma","u_sdfBuffer","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"];t==="scaled"&&e.push("u_zoomSizeRatio"),n&&e.push("u_borderWidth");var a=$(r),i;try{for(a.s();!(i=a.n()).done;){var s=i.value,o=$(s.uniforms),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;e.includes(u.name)||e.push(u.name)}}catch(d){o.e(d)}finally{o.f()}}}catch(d){a.e(d)}finally{a.f()}return e}function mc(r){var n=r.hasBorder,t=n===void 0?!1:n,e=r.fontSizeMode,a=e===void 0?"fixed":e;return{vertexShader:gc(r),fragmentShader:vc({hasBorder:t}),uniforms:pc(r.paths,t,a)}}var bc=new Map;function yc(r){switch(r){case"over":return 0;case"above":return 1;case"below":return 2;case"auto":return 3;default:return 0}}function xc(r,n,t,e){var a=e.color,i=e.margin,s=e.textBorder,o=Ho(e),l=o.paths,u=o.fontSizeMode,d=o.minVisibilityThreshold,c=o.fullVisibilityThreshold,h=o.keepUpright,g=!!s,v=mc({paths:l,hasBorder:g,fontSizeMode:u,minVisibilityThreshold:d,fullVisibilityThreshold:c,keepUpright:h}),_=(function(m){function f(b,y,p){var x;ye(this,f),x=Fe(this,f,[b,y,p]),L(x,"atlasTexture",null),L(x,"atlasNeedsUpdate",!1),L(x,"refreshTimeout",null),L(x,"labelGlyphCache",new Map),L(x,"edgeAttributeTexture",null);var T=zt();if(x.attributeLayout=$e([].concat(oe(l),[T])),x.attrDescriptors=Un([].concat(oe(l),[T]),x.attributeLayout),x.edgeAttributeTexture=new On(b,x.attributeLayout),x.packedAttributeData=new Float32Array(x.attributeLayout.floatsPerItem),x.atlasManager=new Pt,x.gamma=.025,x.sdfBuffer=et.cutoff,x.atlasTexture=b.createTexture(),!x.atlasTexture)throw new Error("EdgeLabelProgram: failed to create atlas texture");b.bindTexture(b.TEXTURE_2D,x.atlasTexture),b.texParameteri(b.TEXTURE_2D,b.TEXTURE_WRAP_S,b.CLAMP_TO_EDGE),b.texParameteri(b.TEXTURE_2D,b.TEXTURE_WRAP_T,b.CLAMP_TO_EDGE),b.texParameteri(b.TEXTURE_2D,b.TEXTURE_MIN_FILTER,b.LINEAR),b.texParameteri(b.TEXTURE_2D,b.TEXTURE_MAG_FILTER,b.LINEAR),b.bindTexture(b.TEXTURE_2D,null),x.atlasManager.on(Pt.ATLAS_UPDATED_EVENT,function(){x.atlasNeedsUpdate=!0,x.refreshTimeout!==null&&clearTimeout(x.refreshTimeout),x.refreshTimeout=setTimeout(function(){x.refreshTimeout=null,x.renderer.refresh()},0)});var w={family:"sans-serif",weight:"normal",style:"normal"};return x.defaultFontKey=x.atlasManager.registerFont(w),x}return Ne(f,m),xe(f,[{key:"getDefinition",value:function(){var y=WebGL2RenderingContext,p=y.FLOAT,x=y.UNSIGNED_BYTE,T=y.TRIANGLE_STRIP,w=new Set,A=[],C=$(l),R;try{for(C.s();!(R=C.n()).done;){var G=R.value,D=$(G.attributes),S;try{for(D.s();!(S=D.n()).done;){var z=S.value,M=z.name.startsWith("a_")?z.name:"a_".concat(z.name);w.has(M)||(w.add(M),A.push({name:M,size:z.size,type:z.type}))}}catch(P){D.e(P)}finally{D.f()}}}catch(P){C.e(P)}finally{C.f()}return{VERTICES:4,VERTEX_SHADER_SOURCE:v.vertexShader,FRAGMENT_SHADER_SOURCE:v.fragmentShader,METHOD:T,UNIFORMS:v.uniforms,ATTRIBUTES:[{name:"a_edgeIndex",size:1,type:p},{name:"a_edgeAttrIndex",size:1,type:p},{name:"a_baseFontSize",size:1,type:p},{name:"a_charMetrics",size:4,type:p},{name:"a_charDims",size:4,type:p},{name:"a_texCoords",size:4,type:p},{name:"a_labelParams",size:2,type:p},{name:"a_color",size:4,type:x,normalized:!0}].concat(oe(g?[{name:"a_borderColor",size:4,type:x,normalized:!0}]:[]),oe(A.filter(function(P){return!["a_curvature","curvature"].includes(P.name)}))),CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:p}],CONSTANT_DATA:[[0,0],[1,0],[0,1],[1,1]]}}},{key:"prepareLabelGlyphs",value:function(y,p){if(p.hidden||!p.text){this.labelGlyphCache.delete(y);return}var x=p.text,T=p.fontKey||this.defaultFontKey;this.atlasManager.ensureGlyphs(x,T);var w=[],A=[],C=0,R=$(x),G;try{for(R.s();!(G=R.n()).done;){var D=G.value,S=D.codePointAt(0);if(S===void 0){w.push(void 0),A.push(C);continue}var z=this.atlasManager.getGlyph(S,T);w.push(z),A.push(C),z&&(C+=z.advance)}}catch(M){R.e(M)}finally{R.f()}this.labelGlyphCache.set(y,{glyphs:w,xOffsets:A,totalWidth:C})}},{key:"processCharacter",value:function(y,p,x,T){var w,A,C,R=this.floats,G=this.STRIDE,D=y*G,S=this.labelGlyphCache.get(p.parentKey);if(!S||!S.glyphs[T]){for(var z=0;z<G;z++)R[D+z]=0;return}var M=S.glyphs[T],P=S.xOffsets[T],E=f.labelColor,I=E&&Ee(E)==="object"&&"color"in E&&E.color?E.color:p.color,F=Je(I),B=D;R[B++]=p.edgeIndex,R[B++]=(w=(A=this.edgeAttributeTexture)===null||A===void 0?void 0:A.getIndex(p.parentKey))!==null&&w!==void 0?w:0,R[B++]=p.size,R[B++]=P,R[B++]=M.advance,R[B++]=S.totalWidth,R[B++]=yc(p.position),R[B++]=M.atlasWidth,R[B++]=M.atlasHeight,R[B++]=M.bearingX,R[B++]=-M.bearingY,R[B++]=M.atlasX,R[B++]=M.atlasY,R[B++]=M.atlasWidth,R[B++]=M.atlasHeight;var V=(C=f.labelMargin)!==null&&C!==void 0?C:p.margin;if(R[B++]=V,R[B++]=0,R[B++]=F,g&&s){var H;typeof s.color=="string"?H=s.color:H=s.color.color||"#ffffff",R[B++]=Je(H)}var N=new Set,q=$(l),X;try{for(q.s();!(X=q.n()).done;){var se=X.value,le=$(se.attributes),Ae;try{for(le.s();!(Ae=le.n()).done;){var ve=Ae.value,re=ve.name.startsWith("a_")?ve.name.slice(2):ve.name;if(re!=="curvature"&&!N.has(re)){N.add(re);for(var Z=0;Z<ve.size;Z++)R[B++]=0}}}catch(te){le.e(te)}finally{le.f()}}}catch(te){q.e(te)}finally{q.f()}}},{key:"processEdgeLabel",value:function(y,p,x){if(this.prepareLabelGlyphs(y,x),this.edgeAttributeTexture&&!x.hidden&&x.text){this.edgeAttributeTexture.allocate(y);var T=this.packedAttributeData;jn(this.attrDescriptors,x.edgeAttributes,T,"",bc,0),this.edgeAttributeTexture.updateAllAttributes(y,T)}return Ie(f,"processLabel",this)([y,p,x])}},{key:"updateAtlasTexture",value:function(){if(this.atlasNeedsUpdate){var y=this.normalProgram.gl,p=this.atlasManager.getTextures();if(p.length!==0){var x=p[0];y.bindTexture(y.TEXTURE_2D,this.atlasTexture),y.texImage2D(y.TEXTURE_2D,0,y.RGBA,x.width,x.height,0,y.RGBA,y.UNSIGNED_BYTE,x.data),y.bindTexture(y.TEXTURE_2D,null),this.atlasNeedsUpdate=!1}}}},{key:"setUniforms",value:function(y,p){var x=p.gl,T=p.uniformLocations,w=this.atlasManager.getTextures(),A=w.length>0?[w[0].width,w[0].height]:[1,1];if(x.uniformMatrix3fv(T.u_matrix,!1,y.matrix),x.uniform1f(T.u_sizeRatio,y.sizeRatio),x.uniform1f(T.u_correctionRatio,y.correctionRatio),x.uniform1f(T.u_pixelRatio,y.pixelRatio),x.uniform1f(T.u_cameraAngle,y.cameraAngle),x.uniform1f(T.u_sdfBufferPixels,et.buffer),x.uniform2f(T.u_resolution,y.width,y.height),x.uniform2f(T.u_atlasSize,A[0],A[1]),x.uniform1f(T.u_gamma,this.gamma),x.uniform1f(T.u_sdfBuffer,this.sdfBuffer),x.activeTexture(x.TEXTURE0),x.bindTexture(x.TEXTURE_2D,this.atlasTexture),x.uniform1i(T.u_atlas,0),T.u_nodeDataTexture!==void 0&&x.uniform1i(T.u_nodeDataTexture,y.nodeDataTextureUnit),T.u_nodeDataTextureWidth!==void 0&&x.uniform1i(T.u_nodeDataTextureWidth,y.nodeDataTextureWidth),T.u_edgeDataTexture!==void 0&&x.uniform1i(T.u_edgeDataTexture,y.edgeDataTextureUnit),T.u_edgeDataTextureWidth!==void 0&&x.uniform1i(T.u_edgeDataTextureWidth,y.edgeDataTextureWidth),T.u_edgeFrameTexture!==void 0&&x.uniform1i(T.u_edgeFrameTexture,y.edgeFrameTextureUnit),T.u_edgeFrameTextureWidth!==void 0&&x.uniform1i(T.u_edgeFrameTextureWidth,y.edgeFrameTextureWidth),g&&s&&T.u_borderWidth!==void 0){var C=s.width/et.buffer*this.sdfBuffer;x.uniform1f(T.u_borderWidth,C)}if(this.edgeAttributeTexture&&T.u_edgeAttributeTexture!==void 0&&(this.edgeAttributeTexture.bind(dt),x.uniform1i(T.u_edgeAttributeTexture,dt),x.uniform1i(T.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),x.uniform1i(T.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem())),u==="scaled"&&T.u_zoomSizeRatio!==void 0){var R=this.renderer.getSetting("zoomToSizeRatioFunction"),G=1/R(y.zoomRatio);x.uniform1f(T.u_zoomSizeRatio,G)}}},{key:"renderProgram",value:function(y,p){this.updateAtlasTexture(),this.atlasManager.hasPendingGlyphs()&&(this.atlasManager.flush(),this.updateAtlasTexture()),this.edgeAttributeTexture&&this.edgeAttributeTexture.upload(),Ie(f,"renderProgram",this)([y,p])}},{key:"registerFont",value:function(y){var p=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"normal",x=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"normal";return this.atlasManager.registerFont({family:y,weight:p,style:x})}},{key:"getAtlasManager",value:function(){return this.atlasManager}},{key:"ensureGlyphsReady",value:function(y,p){var x=p||this.defaultFontKey,T=$(y),w;try{for(T.s();!(w=T.n()).done;){var A=w.value;this.atlasManager.ensureGlyphs(A,x)}}catch(C){T.e(C)}finally{T.f()}this.atlasManager.flush()}},{key:"measureLabelAtlasWidth",value:function(y,p){var x=p||this.defaultFontKey;this.atlasManager.ensureGlyphs(y,x),this.atlasManager.hasPendingGlyphs()&&this.atlasManager.flush();var T=0,w=$(y),A;try{for(w.s();!(A=w.n()).done;){var C=A.value,R=C.codePointAt(0);if(R!==void 0){var G=this.atlasManager.getGlyph(R,x);G&&(T+=G.advance)}}}catch(D){w.e(D)}finally{w.f()}return T}},{key:"measureLabel",value:function(y,p,x){var T=this.measureLabelAtlasWidth(y,x),w=p/et.fontSize;return{width:T*w,height:p,textHeight:p}}},{key:"kill",value:function(){var y=this.normalProgram.gl;this.refreshTimeout!==null&&(clearTimeout(this.refreshTimeout),this.refreshTimeout=null),this.atlasTexture&&(y.deleteTexture(this.atlasTexture),this.atlasTexture=null),this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),this.atlasManager.destroy(),this.labelGlyphCache.clear(),Ie(f,"kill",this)([])}}])})(Go);return L(_,"labelColor",a),L(_,"labelMargin",i),new _(r,n,t)}function _c(){var r=`
// No extremity - always returns positive (outside)
float extremity_none(vec2 uv, float lengthRatio, float widthRatio) {
  return 1.0;
}
`;return{name:"none",glsl:r,length:0,widthFactor:1,margin:0,uniforms:[],attributes:[]}}function Tc(r,n,t,e,a,i,s){var o,l,u=Bo(e),d=u.paths,c=u.layers,h=u.defaultHead,g=u.defaultTail,v=[_c()].concat(oe(u.extremities)),_={},m={};d.forEach(function(D,S){return _[D.name]=S}),v.forEach(function(D,S){return m[D.name]=S});var f=(o=m[h])!==null&&o!==void 0?o:0,b=(l=m[g])!==null&&l!==void 0?l:0,y=null,p=$e([].concat(oe(d),oe(c))),x=(function(D){function S(z,M,P){var E;ye(this,S),y||(y=li({paths:d,extremities:v,layers:c,antialias:a})),E=Fe(this,S,[z,M,P]),L(E,"layerLifecycles",new Map),L(E,"needsShaderRegeneration",!1),L(E,"edgeAttributeTexture",null),L(E,"layout",p),L(E,"attrDescriptors",[]),L(E,"lifecycleIndexOffset",d.length),E._pickingBuffer=M,E.edgeAttributeTexture=new On(z,E.layout),E.packedAttributeData=new Float32Array(E.layout.floatsPerItem),c.forEach(function(F,B){if(F.lifecycle){var V={gl:z,renderer:{refresh:function(){return P.refresh()}},getUniformLocation:function(N){return z.getUniformLocation(E.normalProgram.program,N)},requestShaderRegeneration:function(){E.needsShaderRegeneration=!0},requestRefresh:function(){P.refresh()}};E.layerLifecycles.set(B,F.lifecycle(V))}}),E.layerLifecycles.forEach(function(F){var B;return(B=F.init)===null||B===void 0?void 0:B.call(F)});var I=new Map;return E.layerLifecycles.forEach(function(F,B){F.getAttributeData&&I.set(d.length+B,F)}),E.attrDescriptors=Un([].concat(oe(d),oe(c)),E.layout,I),E}return Ne(S,D),xe(S,[{key:"getAttributeTexture",value:function(){return this.edgeAttributeTexture}},{key:"resolveEdgeIds",value:function(M,P,E){var I=M,F=0,B=f,V=b,H=P?I.selfLoopPath:E&&I.parallelPath?I.parallelPath:I.path;H&&_[H]!==void 0&&(F=_[H]),I.head&&I.head!=="none"&&m[I.head]!==void 0&&(B=m[I.head]),I.tail&&I.tail!=="none"&&m[I.tail]!==void 0&&(V=m[I.tail]);var N=v[B],q=v[V];return{pathId:F,headId:B,tailId:V,headLengthRatio:lt(N.length)?0:N.length,tailLengthRatio:lt(q.length)?0:q.length}}},{key:"getDefinition",value:function(){var M=WebGL2RenderingContext,P=M.TRIANGLE_STRIP,E=P,I=y;return{VERTICES:I.verticesPerEdge,VERTEX_SHADER_SOURCE:I.vertexShader,FRAGMENT_SHADER_SOURCE:I.fragmentShader,METHOD:E,UNIFORMS:I.uniforms,ATTRIBUTES:I.attributes,CONSTANT_ATTRIBUTES:I.constantAttributes,CONSTANT_DATA:I.constantData}}},{key:"maybeRegenerateShaders",value:function(){var M=this;if(this.needsShaderRegeneration){this.needsShaderRegeneration=!1;var P=c.map(function(N,q){var X=M.layerLifecycles.get(q);return X!=null&&X.regenerate?X.regenerate():N});y=li({paths:d,extremities:v,layers:P,antialias:this.renderer.getSetting("antialiasEdges")});var E=this.normalProgram.gl,I=this.normalProgram,F=I.program,B=I.buffer,V=I.vertexShader,H=I.fragmentShader;E.deleteProgram(F),E.deleteBuffer(B),E.deleteShader(V),E.deleteShader(H),this.normalProgram=this.getProgramInfo("normal",E,y.vertexShader,y.fragmentShader,this._pickingBuffer)}}},{key:"process",value:function(M,P,E,I,F,B){var V=P*this.STRIDE;if(F.visibility==="hidden"||E.visibility==="hidden"||I.visibility==="hidden"){for(var H=V+this.STRIDE;V<H;V++)this.floats[V]=0;this.floats[P*this.STRIDE]=Fo;return}this.processVisibleItem(Pn(M),V,E,I,F,B)}},{key:"processVisibleItem",value:function(M,P,E,I,F,B){var V,H=this.floats,N=this.ints;H[P++]=B,H[P++]=Je(F.color),N[P++]=M,H[P++]=(V=F.opacity)!==null&&V!==void 0?V:1;var q=this.packedAttributeData;jn(this.attrDescriptors,F,q,F.color,this.layerLifecycles,this.lifecycleIndexOffset),this.edgeAttributeTexture.updateAllAttributesAtRow(B,q)}},{key:"setUniforms",value:function(M,P){var E=this,I=P.gl,F=P.uniformLocations;F.u_matrix&&I.uniformMatrix3fv(F.u_matrix,!1,M.matrix),F.u_sizeRatio&&I.uniform1f(F.u_sizeRatio,M.sizeRatio),F.u_correctionRatio&&I.uniform1f(F.u_correctionRatio,M.correctionRatio),F.u_zoomRatio&&I.uniform1f(F.u_zoomRatio,M.zoomRatio),F.u_pixelRatio&&I.uniform1f(F.u_pixelRatio,M.pixelRatio),F.u_cameraAngle&&I.uniform1f(F.u_cameraAngle,M.cameraAngle),F.u_feather&&I.uniform1f(F.u_feather,M.antiAliasingFeather),F.u_minEdgeThickness&&I.uniform1f(F.u_minEdgeThickness,M.minEdgeThickness),F.u_pickingPadding&&I.uniform1f(F.u_pickingPadding,M.edgePickingPadding),F.u_nodeDataTexture&&I.uniform1i(F.u_nodeDataTexture,M.nodeDataTextureUnit),F.u_nodeDataTextureWidth&&I.uniform1i(F.u_nodeDataTextureWidth,M.nodeDataTextureWidth),F.u_edgeDataTexture&&I.uniform1i(F.u_edgeDataTexture,M.edgeDataTextureUnit),F.u_edgeDataTextureWidth&&I.uniform1i(F.u_edgeDataTextureWidth,M.edgeDataTextureWidth),F.u_edgeFrameTexture&&I.uniform1i(F.u_edgeFrameTexture,M.edgeFrameTextureUnit),F.u_edgeFrameTextureWidth&&I.uniform1i(F.u_edgeFrameTextureWidth,M.edgeFrameTextureWidth),this.edgeAttributeTexture&&this.layout.floatsPerItem>0&&(this.edgeAttributeTexture.bind(dt),F.u_edgeAttributeTexture&&I.uniform1i(F.u_edgeAttributeTexture,dt),F.u_edgeAttributeTextureWidth&&I.uniform1i(F.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),F.u_edgeAttributeTexelsPerEdge&&I.uniform1i(F.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem()));var B=new Set;d.forEach(function(V){V.uniforms.forEach(function(H){B.has(H.name)||(B.add(H.name),E.setTypedUniform(H,P))})}),v.forEach(function(V){V.uniforms.forEach(function(H){B.has(H.name)||(B.add(H.name),E.setTypedUniform(H,P))})}),c.forEach(function(V){V.uniforms.forEach(function(H){B.has(H.name)||(B.add(H.name),E.setTypedUniform(H,P))})})}},{key:"render",value:function(M,P,E){this.maybeRegenerateShaders(),Ie(S,"render",this)([M,P,E])}},{key:"renderProgram",value:function(M,P){this.layerLifecycles.forEach(function(E){var I;return(I=E.beforeRender)===null||I===void 0?void 0:I.call(E)}),Ie(S,"renderProgram",this)([M,P])}},{key:"uploadAttributeTexture",value:function(){this.edgeAttributeTexture&&this.layout.floatsPerItem>0&&this.edgeAttributeTexture.upload()}},{key:"kill",value:function(){this.layerLifecycles.forEach(function(M){var P;return(P=M.kill)===null||P===void 0?void 0:P.call(M)}),this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),Ie(S,"kill",this)([])}}])})(ct),T=v[f],w=v[b],A=K({paths:d,headLengthRatio:lt(T.length)?0:T.length,tailLengthRatio:lt(w.length)?0:w.length},e.label),C=Ho(A),R=function(){return{labelProgram:xc(r,null,t,A),labelBackgroundProgram:cc(r,n,t,{shaderConfig:C})}},G=new nc(r,{paths:d,extremities:v,layers:c,nodeShapes:i,nodeLayers:s});return{edgeProgram:new x(r,null,t),createLabelPrograms:R,framePass:G}}function Sc(r){return Ee(r)==="object"&&"uniforms"in r&&Array.isArray(r.uniforms)}function Ec(r){return Ee(r)==="object"&&"uniforms"in r&&"attributes"in r&&"glsl"in r}function wc(r){return Ee(r)==="object"&&"uniforms"in r&&"attributes"in r&&"segments"in r}function Ac(r){return Ee(r)==="object"&&"uniforms"in r&&"attributes"in r&&"length"in r}function Rc(r){return Ee(r)==="object"&&"uniforms"in r&&"attributes"in r&&"glsl"in r}function Dc(r){return Ee(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function Cc(r){return Ee(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function kc(r){return Ee(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function Lc(r){if(Sc(r))return r;if(Dc(r))return{name:r.name,glsl:r.glsl,inradiusFactor:r.inradiusFactor,uniforms:[]};throw new Error("Invalid node shape specification: ".concat(JSON.stringify(r)))}function Pc(r){if(Ec(r))return r;if(du(r))return{name:r.name,glsl:r.glsl,uniforms:[],attributes:[]};throw new Error("Invalid node layer specification: ".concat(JSON.stringify(r)))}function Ic(r){if(wc(r))return r;if(Cc(r))return{name:r.name,glsl:r.glsl,segments:r.segments,uniforms:[],attributes:[]};throw new Error("Invalid edge path specification: ".concat(JSON.stringify(r)))}function Fc(r){if(Rc(r))return r;if(cu(r))return{name:r.name,glsl:r.glsl,uniforms:[],attributes:[]};throw new Error("Invalid edge layer specification: ".concat(JSON.stringify(r)))}function Nc(r){if(Ac(r))return r;if(kc(r))return{name:r.name,glsl:r.glsl,length:r.length,widthFactor:r.widthFactor,margin:0,uniforms:[],attributes:[]};throw new Error("Invalid edge extremity specification: ".concat(JSON.stringify(r)))}function $o(r){var n,t,e=(n=r?.shapes)!==null&&n!==void 0?n:Tr.shapes,a=(t=r?.layers)!==null&&t!==void 0?t:Tr.layers,i=e.map(Lc),s=a.map(Pc);if(i.length===0)throw new Error("At least one node shape must be specified.");if(s.length===0)throw new Error("At least one node layer must be specified.");return{shapes:i,layers:s}}function Gc(r){var n,t,e,a=(n=r?.paths)!==null&&n!==void 0?n:wn.paths,i=(t=r?.extremities)!==null&&t!==void 0?t:wn.extremities,s=(e=r?.layers)!==null&&e!==void 0?e:wn.layers,o=a.map(Ic),l=i.map(Nc).filter(function(d){return d!==null}),u=s.map(Fc);if(o.length===0)throw new Error("At least one edge path must be specified.");if(u.length===0)throw new Error("At least one edge layer must be specified.");return{paths:o,extremities:l,layers:u}}function Vo(r,n){var t={},e=$(r),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;i.variables&&Object.assign(t,i.variables)}}catch(s){e.e(s)}finally{e.f()}return Object.assign(t,n||{}),t}function zc(r,n,t,e,a){var i=$o(e),s=i.shapes,o=i.layers,l=Vo(s,e?.variables),u=Gd(r,n,t,{shapes:s,layers:o,label:e?.label,backdrop:e?.backdrop,labelAttachments:e?.labelAttachments},a);return K(K({},u),{},{variables:l})}function Mc(r,n,t,e,a,i){var s=Gc(e),o=s.paths,l=s.extremities,u=s.layers,d=$o(i),c=d.shapes,h=d.layers,g=Vo(o,e?.variables),v=Tc(r,n,t,{paths:o,extremities:l,layers:u,defaultHead:e?.defaultHead,defaultTail:e?.defaultTail,label:e?.label},a,c,h);return K(K({},v),{},{variables:g,paths:o})}var Wc=2;function Bc(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:Wc,a=n.canvas,i=a.width,s=a.height,o=t.x,l=t.y,u=t.rowHeight,d=t.maxRowWidth,c={},h=[],g=$(r),v;try{for(g.s();!(v=g.n()).done;){var _=v.value,m=_.width+e,f=_.height+e;if(m>i||f>s||o+m>i&&l+u+f>s){h.push(_);continue}o+m>i&&(d=Math.max(d,o),o=0,l+=u,u=f),_.draw(n,o,l),c[_.key]={x:o,y:l,width:_.width,height:_.height},o+=m,u=Math.max(u,f)}}catch(b){g.e(b)}finally{g.f()}return d=Math.max(d,o),{atlas:c,cursor:{x:o,y:l,rowHeight:u,maxRowWidth:d},remaining:h}}function We(r,n,t,e){var a=Object.defineProperty;try{a({},"",{})}catch{a=0}We=function(i,s,o,l){function u(d,c){We(i,d,function(h){return this._invoke(d,c,h)})}s?a?a(i,s,{value:o,enumerable:!l,configurable:!l,writable:!l}):i[s]=o:(u("next",0),u("throw",1),u("return",2))},We(r,n,t,e)}function Oe(){var r,n,t=typeof Symbol=="function"?Symbol:{},e=t.iterator||"@@iterator",a=t.toStringTag||"@@toStringTag";function i(g,v,_,m){var f=v&&v.prototype instanceof o?v:o,b=Object.create(f.prototype);return We(b,"_invoke",(function(y,p,x){var T,w,A,C=0,R=x||[],G=!1,D={p:0,n:0,v:r,a:S,f:S.bind(r,4),d:function(z,M){return T=z,w=0,A=r,D.n=M,s}};function S(z,M){for(w=z,A=M,n=0;!G&&C&&!P&&n<R.length;n++){var P,E=R[n],I=D.p,F=E[2];z>3?(P=F===M)&&(A=E[(w=E[4])?5:(w=3,3)],E[4]=E[5]=r):E[0]<=I&&((P=z<2&&I<E[1])?(w=0,D.v=M,D.n=E[1]):I<F&&(P=z<3||E[0]>M||M>F)&&(E[4]=z,E[5]=M,D.n=F,w=0))}if(P||z>1)return s;throw G=!0,M}return function(z,M,P){if(C>1)throw TypeError("Generator is already running");for(G&&M===1&&S(M,P),w=M,A=P;(n=w<2?r:A)||!G;){T||(w?w<3?(w>1&&(D.n=-1),S(w,A)):D.n=A:D.v=A);try{if(C=2,T){if(w||(z="next"),n=T[z]){if(!(n=n.call(T,A)))throw TypeError("iterator result is not an object");if(!n.done)return n;A=n.value,w<2&&(w=0)}else w===1&&(n=T.return)&&n.call(T),w<2&&(A=TypeError("The iterator does not provide a '"+z+"' method"),w=1);T=r}else if((n=(G=D.n<0)?A:y.call(p,D))!==s)break}catch(E){T=r,w=1,A=E}finally{C=1}}return{value:n,done:G}}})(g,_,m),!0),b}var s={};function o(){}function l(){}function u(){}n=Object.getPrototypeOf;var d=[][e]?n(n([][e]())):(We(n={},e,function(){return this}),n),c=u.prototype=o.prototype=Object.create(d);function h(g){return Object.setPrototypeOf?Object.setPrototypeOf(g,u):(g.__proto__=u,We(g,a,"GeneratorFunction")),g.prototype=Object.create(c),g}return l.prototype=u,We(c,"constructor",u),We(u,"constructor",l),l.displayName="GeneratorFunction",We(u,a,"GeneratorFunction"),We(c),We(c,a,"Generator"),We(c,e,function(){return this}),We(c,"toString",function(){return"[object Generator]"}),(Oe=function(){return{w:i,m:h}})()}function di(r,n,t,e,a,i,s){try{var o=r[i](s),l=o.value}catch(u){return void t(u)}o.done?n(l):Promise.resolve(l).then(e,a)}function It(r){return function(){var n=this,t=arguments;return new Promise(function(e,a){var i=r.apply(n,t);function s(l){di(i,e,a,s,o,"next",l)}function o(l){di(i,e,a,s,o,"throw",l)}s(void 0)})}}var _n=new Map,ci=!1;function Oc(r){return new Promise(function(n,t){var e=new FileReader;e.onload=function(){return n(e.result)},e.onerror=t,e.readAsDataURL(r)})}function Uc(r){if(!_n.has(r)){var n=fetch(r).then(function(t){return t.blob()}).then(Oc).catch(function(){return _n.delete(r),null});_n.set(r,n)}return _n.get(r)}function jc(r){return Cr.apply(this,arguments)}function Cr(){return Cr=It(Oe().m(function r(n){var t,e,a;return Oe().w(function(i){for(;;)switch(i.n){case 0:return t=document.createElement("div"),t.innerHTML=n,e=Array.from(t.querySelectorAll("img[src]")),a=e.filter(function(s){return!s.getAttribute("src").startsWith("data:")}),i.n=1,Promise.all(a.map((function(){var s=It(Oe().m(function o(l){var u;return Oe().w(function(d){for(;;)switch(d.n){case 0:return d.n=1,Uc(l.getAttribute("src"));case 1:u=d.v,u&&l.setAttribute("src",u);case 2:return d.a(2)}},o)}));return function(o){return s.apply(this,arguments)}})()));case 1:return i.a(2,t.innerHTML)}},r)})),Cr.apply(this,arguments)}function qo(r){return kr.apply(this,arguments)}function kr(){return kr=It(Oe().m(function r(n){var t,e,a,i,s,o,l,u,d,c,h,g,v,_=arguments;return Oe().w(function(m){for(;;)switch(m.n){case 0:if(t=_.length>1&&_[1]!==void 0?_[1]:1,e=n instanceof SVGElement?new XMLSerializer().serializeToString(n):n,a=new DOMParser,i=a.parseFromString(e,"image/svg+xml"),s=i.querySelector("svg"),s){m.n=1;break}return m.a(2,null);case 1:if(o=parseFloat(s.getAttribute("width")||""),l=parseFloat(s.getAttribute("height")||""),(!(o>0)||!(l>0))&&(u=s.getAttribute("viewBox"),u&&(d=u.trim().split(/[\s,]+/),o=parseFloat(d[2]),l=parseFloat(d[3]))),!(!(o>0)||!(l>0))){m.n=2;break}return console.warn("Sigma: SVG label attachment has no parseable dimensions — skipped."),m.a(2,null);case 2:return c=Math.ceil(o*t),h=Math.ceil(l*t),g=new Blob([e],{type:"image/svg+xml"}),v=URL.createObjectURL(g),m.a(2,new Promise(function(f){var b=new Image;b.onload=function(){var y=document.createElement("canvas");y.width=c,y.height=h,y.getContext("2d").drawImage(b,0,0,c,h),URL.revokeObjectURL(v);try{y.getContext("2d").getImageData(0,0,1,1)}catch(p){if(p instanceof DOMException&&p.name==="SecurityError"){ci||(ci=!0,console.warn('Sigma: A label attachment was skipped because the rendered canvas is tainted. SVG with <foreignObject> (used by the "html" attachment type) is blocked in Chromium and Safari. Use type: "canvas" with Canvas 2D rendering instead.')),f(null);return}throw p}f(y)},b.onerror=function(){URL.revokeObjectURL(v),f(null)},b.src=v}))}},r)})),kr.apply(this,arguments)}function Hc(r,n){var t=document.createElement("div");t.style.cssText="position:fixed;left:-99999px;top:0;visibility:hidden;width:max-content;height:max-content",t.innerHTML=(n?"<style>".concat(n,"</style>"):"")+r,document.body.appendChild(t);var e=t.getBoundingClientRect(),a=e.width,i=e.height;return document.body.removeChild(t),{width:Math.ceil(a),height:Math.ceil(i)}}function $c(r,n,t,e){return Lr.apply(this,arguments)}function Lr(){return Lr=It(Oe().m(function r(n,t,e,a){var i,s,o,l,u,d,c,h,g=arguments;return Oe().w(function(v){for(;;)switch(v.n){case 0:return i=g.length>4&&g[4]!==void 0?g[4]:1,s=n instanceof HTMLElement?n.outerHTML:n,v.n=1,jc(s);case 1:return o=v.v,(e==null||a==null)&&(l=Hc(o,t),e=e??l.width,a=a??l.height),u=Math.ceil(e*i),d=Math.ceil(a*i),c=t?"<style>".concat(t,"</style>"):"",h='<svg xmlns="http://www.w3.org/2000/svg" '+'width="'.concat(u,'" height="').concat(d,'" viewBox="0 0 ').concat(e," ").concat(a,'">')+'<foreignObject width="'.concat(e,'" height="').concat(a,'">')+'<body xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0">'.concat(c).concat(o,"</body>")+"</foreignObject></svg>",v.a(2,qo(h,1))}},r)})),Lr.apply(this,arguments)}function Vc(r){return Pr.apply(this,arguments)}function Pr(){return Pr=It(Oe().m(function r(n){var t,e=arguments,a;return Oe().w(function(i){for(;;)switch(i.n){case 0:t=e.length>1&&e[1]!==void 0?e[1]:1,a=n.type,i.n=a==="canvas"?1:a==="svg"?2:a==="html"?3:4;break;case 1:return i.a(2,n.canvas);case 2:return i.a(2,qo(n.svg,t));case 3:return i.a(2,$c(n.html,n.css,n.width,n.height,t));case 4:return i.a(2)}},r)})),Pr.apply(this,arguments)}var Et=2048,qc=(function(){function r(n,t,e){ye(this,r),L(this,"cache",new Map),L(this,"pending",new Set),L(this,"atlas",{}),L(this,"glTexture",null),L(this,"dirty",!0),this.gl=n,this.renderers=t,this.scheduleRender=e,this.packCanvas=document.createElement("canvas"),this.packCanvas.width=Et,this.packCanvas.height=Et,this.packCtx=this.packCanvas.getContext("2d")}return xe(r,[{key:"renderAttachment",value:function(t,e,a){var i=this,s="".concat(t,":").concat(e);if(!(this.cache.has(s)||this.pending.has(s))){var o=this.renderers[e];if(o){var l=o(a);if(l){this.pending.add(s);var u=a.pixelRatio;Promise.resolve(l).then((function(){var d=It(Oe().m(function c(h){var g;return Oe().w(function(v){for(;;)switch(v.n){case 0:if(i.pending.has(s)){v.n=1;break}return v.a(2);case 1:if(i.pending.delete(s),h){v.n=2;break}return v.a(2);case 2:return v.n=3,Vc(h,u);case 3:if(g=v.v,!(!g||g.width===0||g.height===0)){v.n=4;break}return v.a(2);case 4:i.cache.set(s,{image:g,width:g.width,height:g.height}),i.dirty=!0,i.scheduleRender();case 5:return v.a(2)}},c)}));return function(c){return d.apply(this,arguments)}})())}}}}},{key:"regenerateAtlas",value:function(){if(this.dirty){this.dirty=!1;var t=[];if(this.cache.forEach(function(u,d){t.push({key:d,width:u.width,height:u.height,draw:function(h,g,v){h.drawImage(u.image,g,v)}})}),t.length===0){this.atlas={},this.deleteGLTexture();return}var e={x:0,y:0,rowHeight:0,maxRowWidth:0};this.packCtx.clearRect(0,0,Et,Et);var a=Bc(t,this.packCtx,e),i=a.atlas,s=a.remaining;this.atlas=i,s.length>0&&console.warn("Sigma: ".concat(s.length," label attachment(s) could not fit in the ").concat(Et,"x").concat(Et," atlas and will not be rendered.")),this.deleteGLTexture();var o=this.gl,l=o.createTexture();o.activeTexture(o.TEXTURE0+ia),o.bindTexture(o.TEXTURE_2D,l),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),o.texImage2D(o.TEXTURE_2D,0,o.RGBA,o.RGBA,o.UNSIGNED_BYTE,this.packCanvas),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),this.glTexture=l}}},{key:"bindTexture",value:function(t){if(this.glTexture){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.glTexture)}}},{key:"getEntry",value:function(t,e){var a="".concat(t,":").concat(e);return this.atlas[a]||null}},{key:"invalidateNode",value:function(t){var e="".concat(t,":"),a=$(this.cache.keys()),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;s.startsWith(e)&&(this.cache.delete(s),this.dirty=!0)}}catch(d){a.e(d)}finally{a.f()}var o=$(this.pending),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;u.startsWith(e)&&this.pending.delete(u)}}catch(d){o.e(d)}finally{o.f()}}},{key:"restore",value:function(){this.glTexture=null,this.dirty=!0}},{key:"clear",value:function(){this.cache.clear(),this.pending.clear(),this.atlas={},this.dirty=!0,this.deleteGLTexture()}},{key:"kill",value:function(){this.clear(),this.packCanvas=null,this.packCtx=null,this.gl=null}},{key:"deleteGLTexture",value:function(){this.glTexture&&(this.gl.deleteTexture(this.glTexture),this.glTexture=null)}}])})(),hi=(function(){function r(n){ye(this,r),L(this,"buckets",new Map),L(this,"keyDepth",new Map);var t=$(n),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;this.buckets.set(a,new Set)}}catch(i){t.e(i)}finally{t.f()}}return xe(r,[{key:"has",value:function(t){return this.keyDepth.has(t)}},{key:"getBucket",value:function(t){return this.buckets.get(t)}},{key:"set",value:function(t,e){var a,i=this.keyDepth.get(t);if(i!==e){var s=this.buckets.get(e);if(!s)throw new Error('Sigma: "'.concat(e,'" is not a declared depth layer'));i!==void 0&&((a=this.buckets.get(i))===null||a===void 0||a.delete(t)),s.add(t),this.keyDepth.set(t,e)}}},{key:"remove",value:function(t){var e=this.keyDepth.get(t);e!==void 0&&(this.buckets.get(e).delete(t),this.keyDepth.delete(t))}},{key:"clearAll",value:function(){var t=$(this.buckets.values()),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;a.clear()}}catch(i){t.e(i)}finally{t.f()}this.keyDepth.clear()}},{key:"getSorted",value:function(t,e){var a=this.buckets.get(t);return!a||a.size===0?[]:oe(a).sort(function(i,s){return e(i)-e(s)})}}])})(),Xc=(function(r){function n(t,e){return ye(this,n),Fe(this,n,[t,2,e])}return Ne(n,r),xe(n,[{key:"updateNode",value:function(e,a,i,s,o,l,u,d){var c=this.indexMap.get(e);if(c===void 0)throw new Error('Node "'.concat(e,'" not allocated in NodeDataTexture'));var h=bt(d),g=De(h,4),v=g[0],_=g[1],m=g[2],f=g[3],b=c*2*4;this.data[b]=a,this.data[b+1]=i,this.data[b+2]=s,this.data[b+3]=o,this.data[b+4]=l,this.data[b+5]=u,this.data[b+6]=v*65536+_*256+m,this.data[b+7]=f/255,this.markDirty(c)}}])})(ra),Yc=1024,Kc=1.5,fi=(function(){function r(n,t){var e;if(ye(this,r),L(this,"texture",null),L(this,"framebuffer",null),!n.getExtension("EXT_color_buffer_float"))throw new Error("sigma: EXT_color_buffer_float is required for label/edge placement but is unavailable in this WebGL2 context.");this.gl=n,this.maxTextureSize=n.getParameter(n.MAX_TEXTURE_SIZE),this.channels=t.channels,this.capacity=this.roundUpToPowerOfTwo((e=t.initialCapacity)!==null&&e!==void 0?e:Yc);var a=this.computeDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.create()}return xe(r,[{key:"roundUpToPowerOfTwo",value:function(t){return Math.pow(2,Math.ceil(Math.log2(Math.max(1,t))))}},{key:"computeDimensions",value:function(t){var e=Math.min(t,this.maxTextureSize),a=Math.ceil(t/e);return{width:e,height:a}}},{key:"create",value:function(){var t=this.gl,e=this.channels===1?t.R32F:t.RGBA32F,a=this.channels===1?t.RED:t.RGBA;if(this.texture=t.createTexture(),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture),t.texImage2D(t.TEXTURE_2D,0,e,this.textureWidth,this.textureHeight,0,a,t.FLOAT,null),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),this.framebuffer=t.createFramebuffer(),t.bindFramebuffer(t.FRAMEBUFFER,this.framebuffer),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,this.texture,0),t.checkFramebufferStatus(t.FRAMEBUFFER)!==t.FRAMEBUFFER_COMPLETE)throw new Error("sigma: float framebuffer for frame-pass placement is incomplete.");t.bindFramebuffer(t.FRAMEBUFFER,null),t.bindTexture(t.TEXTURE_2D,null)}},{key:"ensureCapacity",value:function(t){if(!(t<=this.capacity)){var e=this.gl;this.capacity=this.roundUpToPowerOfTwo(Math.ceil(t*Kc));var a=this.computeDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.texture&&e.deleteTexture(this.texture),this.framebuffer&&e.deleteFramebuffer(this.framebuffer),this.create()}}},{key:"bindAsRenderTarget",value:function(){var t=this.gl;t.bindFramebuffer(t.FRAMEBUFFER,this.framebuffer),t.viewport(0,0,this.textureWidth,this.textureHeight)}},{key:"bind",value:function(t){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.texture)}},{key:"getTexture",value:function(){return this.texture}},{key:"getTextureWidth",value:function(){return this.textureWidth}},{key:"getTextureHeight",value:function(){return this.textureHeight}},{key:"restore",value:function(){this.gl.getExtension("EXT_color_buffer_float"),this.create()}},{key:"kill",value:function(){var t=this.gl;this.texture&&(t.deleteTexture(this.texture),this.texture=null),this.framebuffer&&(t.deleteFramebuffer(this.framebuffer),this.framebuffer=null)}}])})(),Zc=(function(r){function n(t,e){return ye(this,n),Fe(this,n,[t,2,e])}return Ne(n,r),xe(n,[{key:"updateEdge",value:function(e,a,i,s,o,l){var u=arguments.length>6&&arguments[6]!==void 0?arguments[6]:0,d=arguments.length>7&&arguments[7]!==void 0?arguments[7]:0,c=arguments.length>8&&arguments[8]!==void 0?arguments[8]:0,h=this.indexMap.get(e);if(h===void 0)throw new Error('Edge "'.concat(e,'" not allocated in EdgeDataTexture'));var g=h*this.TEXELS_PER_ITEM*4;this.data[g+0]=a,this.data[g+1]=i,this.data[g+2]=s,this.data[g+3]=0,this.data[g+4]=o,this.data[g+5]=l,this.data[g+6]=u,this.data[g+7]=(d&15)<<4|c&15,this.markDirty(h)}}])})(ra);function Qc(r,n){if(r==null)return{};var t={};for(var e in r)if({}.hasOwnProperty.call(r,e)){if(n.indexOf(e)!==-1)continue;t[e]=r[e]}return t}function gi(r,n){if(r==null)return{};var t,e,a=Qc(r,n);if(Object.getOwnPropertySymbols){var i=Object.getOwnPropertySymbols(r);for(e=0;e<i.length;e++)t=i[e],n.indexOf(t)===-1&&{}.propertyIsEnumerable.call(r,t)&&(a[t]=r[t])}return a}var Jc=["factor"],eh=["factor"],vi=1.5,vr={x:.5,y:.5,angle:0,ratio:1},pi=(function(r){function n(){var t;ye(this,n);for(var e=arguments.length,a=new Array(e),i=0;i<e;i++)a[i]=arguments[i];return t=Fe(this,n,[].concat(a)),L(t,"minRatio",null),L(t,"maxRatio",null),L(t,"enabled",!0),L(t,"enabledZooming",!0),L(t,"enabledPanning",!0),L(t,"enabledRotation",!0),L(t,"constrainState",null),L(t,"state",K({},vr)),L(t,"previousState",K({},vr)),L(t,"nextFrame",null),L(t,"currentAnimationFrom",null),L(t,"currentAnimationTo",null),L(t,"animationCallback",null),t}return Ne(n,r),xe(n,[{key:"x",get:function(){return this.state.x}},{key:"y",get:function(){return this.state.y}},{key:"angle",get:function(){return this.state.angle}},{key:"ratio",get:function(){return this.state.ratio}},{key:"getState",value:function(){return K({},this.state)}},{key:"getPreviousState",value:function(){return K({},this.previousState)}},{key:"getBoundedRatio",value:function(e){var a=e;return typeof this.minRatio=="number"&&(a=Math.max(a,this.minRatio)),typeof this.maxRatio=="number"&&(a=Math.min(a,this.maxRatio)),a}},{key:"validateState",value:function(e){var a=this.getState();return this.enabledPanning&&typeof e.x=="number"&&(a.x=e.x),this.enabledPanning&&typeof e.y=="number"&&(a.y=e.y),this.enabledZooming&&typeof e.ratio=="number"&&(a.ratio=this.getBoundedRatio(e.ratio)),this.enabledRotation&&typeof e.angle=="number"&&(a.angle=e.angle),this.constrainState?this.constrainState(a):a}},{key:"isAnimating",value:function(){return this.nextFrame!==null}},{key:"setState",value:function(e){if(!this.enabled)return this;var a=this.validateState(e);return Wu(this.state,a)?this:(this.previousState=this.state,this.state=a,this.emit("updated",this.getState()),this)}},{key:"updateState",value:function(e){return this.setState(e(this.getState())),this}},{key:"animate",value:function(e,a){var i=this;return this.enabled?new Promise(function(s){return i.runAnimation(e,K(K({},Uu),a),s)}):Promise.resolve()}},{key:"cancelAnimation",value:function(){return this.nextFrame!==null&&(cancelAnimationFrame(this.nextFrame),this.nextFrame=null),this.resolveAnimation(),this.emitAnimationEnd(!1),this}},{key:"zoomIn",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},a=e.factor,i=a===void 0?vi:a,s=gi(e,Jc);return this.animate({ratio:this.ratio/i},s)}},{key:"zoomOut",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},a=e.factor,i=a===void 0?vi:a,s=gi(e,eh);return this.animate({ratio:this.ratio*i},s)}},{key:"reset",value:function(e){return this.animate(vr,e)}},{key:"runAnimation",value:function(e,a,i){var s=this,o=mo(a.easing),l=Date.now(),u=this.getState(),d=this.validateState(e),c=function(){if(!s.enabled){s.cancelAnimation();return}var g=a.duration>0?(Date.now()-l)/a.duration:1;if(g>=1){s.nextFrame=null,s.setState(d),s.resolveAnimation(),s.emitAnimationEnd(!0);return}var v=o(g);s.setState({x:u.x+(d.x-u.x)*v,y:u.y+(d.y-u.y)*v,angle:u.angle+(d.angle-u.angle)*v,ratio:u.ratio+(d.ratio-u.ratio)*v}),s.nextFrame=requestAnimationFrame(c)};this.cancelAnimation(),this.currentAnimationFrom=u,this.currentAnimationTo=d,this.animationCallback=i,this.emit("animationStart",{from:u,to:d}),c()}},{key:"resolveAnimation",value:function(){var e=this.animationCallback;this.animationCallback=null,e&&e()}},{key:"emitAnimationEnd",value:function(e){var a=this.currentAnimationFrom,i=this.currentAnimationTo;!a||!i||(this.currentAnimationFrom=null,this.currentAnimationTo=null,this.emit("animationEnd",{from:a,to:i,completed:e}))}}],[{key:"from",value:function(e){var a=new n;return a.setState(e)}}])})(Kr);function Be(r,n){var t=n.getBoundingClientRect();return{x:r.clientX-t.left,y:r.clientY-t.top}}function Qe(r,n){var t=K(K({},Be(r,n)),{},{sigmaDefaultPrevented:!1,preventSigmaDefault:function(){t.sigmaDefaultPrevented=!0},original:r});return t}function ht(r){var n="x"in r?r:K(K({},r.touches[0]||r.previousTouches[0]),{},{original:r.original,sigmaDefaultPrevented:r.sigmaDefaultPrevented,preventSigmaDefault:function(){r.sigmaDefaultPrevented=!0,n.sigmaDefaultPrevented=!0}});return n}function th(r,n){var t=Qe(r,n);return t.delta=Xo(r),t}var nh=2;function Dn(r){for(var n=[],t=0,e=Math.min(r.length,nh);t<e;t++)n.push(r[t]);return n}function Kt(r,n,t){var e={touches:Dn(r.touches).map(function(a){return Be(a,t)}),previousTouches:n.map(function(a){return Be(a,t)}),sigmaDefaultPrevented:!1,preventSigmaDefault:function(){e.sigmaDefaultPrevented=!0},original:r};return e}function Xo(r){if(typeof r.deltaY<"u")return r.deltaY*-3/360;if(typeof r.detail<"u")return r.detail/-9;throw new Error("Captor: could not extract delta from event.")}var Yo=(function(r){function n(t,e){var a;return ye(this,n),a=Fe(this,n),a.container=t,a.renderer=e,a}return Ne(n,r),xe(n)})(Kr),rh=["doubleClickTimeout","doubleClickZoomingDuration","doubleClickZoomingRatio","dragTimeout","draggedEventsTolerance","enableCameraMouseRotation","gestureTarget","inertiaDuration","inertiaRatio","zoomDuration","zoomingRatio"],ah=rh.reduce(function(r,n){return K(K({},r),{},L({},n,Zr[n]))},{});function Zt(r){return r instanceof PointerEvent&&r.pointerType==="touch"}var ih=(function(r){function n(t,e){var a;return ye(this,n),a=Fe(this,n,[t,e]),L(a,"enabled",!0),L(a,"draggedEvents",0),L(a,"downStartTime",null),L(a,"lastMouseX",null),L(a,"lastMouseY",null),L(a,"isMouseDown",!1),L(a,"isMoving",!1),L(a,"isPanningStage",!1),L(a,"movingTimeout",null),L(a,"startCameraState",null),L(a,"clicks",0),L(a,"doubleClickTimeout",null),L(a,"isRightMouseDown",!1),L(a,"startRotationAngle",null),L(a,"startCameraAngle",null),L(a,"currentWheelDirection",0),L(a,"lastWheelAnimationId",0),L(a,"settings",ah),a.handleRightClick=a.handleRightClick.bind(a),a.handleDown=a.handleDown.bind(a),a.handleUp=a.handleUp.bind(a),a.handleMove=a.handleMove.bind(a),a.handleWheel=a.handleWheel.bind(a),a.handleLeave=a.handleLeave.bind(a),a.handleEnter=a.handleEnter.bind(a),t.addEventListener("contextmenu",a.handleRightClick,{capture:!1}),t.addEventListener("pointerdown",a.handleDown,{capture:!1}),t.addEventListener("wheel",a.handleWheel,{capture:!1,passive:!1}),t.addEventListener("pointerleave",a.handleLeave,{capture:!1}),t.addEventListener("pointerenter",a.handleEnter,{capture:!1}),document.addEventListener("pointermove",a.handleMove,{capture:!1}),document.addEventListener("pointerup",a.handleUp,{capture:!1}),a}return Ne(n,r),xe(n,[{key:"kill",value:function(){var e=this.container;e.removeEventListener("contextmenu",this.handleRightClick),e.removeEventListener("pointerdown",this.handleDown),e.removeEventListener("wheel",this.handleWheel),e.removeEventListener("pointerleave",this.handleLeave),e.removeEventListener("pointerenter",this.handleEnter),document.removeEventListener("pointermove",this.handleMove),document.removeEventListener("pointerup",this.handleUp)}},{key:"handleClick",value:function(e){var a=this;if(this.enabled){if(this.clicks++,this.clicks===2)return this.clicks=0,typeof this.doubleClickTimeout=="number"&&(clearTimeout(this.doubleClickTimeout),this.doubleClickTimeout=null),this.handleDoubleClick(e);setTimeout(function(){a.clicks=0,a.doubleClickTimeout=null},this.settings.doubleClickTimeout),this.draggedEvents<this.settings.draggedEventsTolerance&&this.emit("click",Qe(e,this.container))}}},{key:"handleRightClick",value:function(e){this.enabled&&(this.settings.enableCameraMouseRotation&&e.preventDefault(),this.emit("rightClick",Qe(e,this.container)))}},{key:"handleDoubleClick",value:function(e){if(this.enabled){e.preventDefault(),e.stopPropagation();var a=Qe(e,this.container);if(this.emit("doubleClick",a),!a.sigmaDefaultPrevented){var i=this.renderer.getCamera(),s=i.getBoundedRatio(i.getState().ratio/this.settings.doubleClickZoomingRatio);i.animate(this.renderer.getViewportZoomedState(Be(e,this.container),s),{easing:"quadraticInOut",duration:this.settings.doubleClickZoomingDuration})}}}},{key:"handleDown",value:function(e){if(!(!this.enabled||Zt(e))){if(e.button===0){this.startCameraState=this.renderer.getCamera().getState();var a=Be(e,this.container),i=a.x,s=a.y;this.lastMouseX=i,this.lastMouseY=s,this.draggedEvents=0,this.downStartTime=Date.now(),this.isMouseDown=!0}if(e.button===2&&this.settings.enableCameraMouseRotation){var o=Be(e,this.container),l=o.x,u=o.y,d=this.container.offsetWidth/2,c=this.container.offsetHeight/2;this.startRotationAngle=Math.atan2(u-c,l-d),this.startCameraAngle=this.renderer.getCamera().getState().angle,this.isRightMouseDown=!0}this.emit("mousedown",Qe(e,this.container))}}},{key:"handleUp",value:function(e){var a=this;if(!(!this.enabled||Zt(e)||!this.isMouseDown&&!this.isRightMouseDown)){if(this.isRightMouseDown){this.isRightMouseDown=!1,this.startRotationAngle=null,this.startCameraAngle=null,this.emit("mouseup",Qe(e,this.container));return}var i=this.renderer.getCamera();this.isMouseDown=!1,this.isPanningStage&&(this.isPanningStage=!1,this.renderer._setPanning(!1)),typeof this.movingTimeout=="number"&&(clearTimeout(this.movingTimeout),this.movingTimeout=null);var s=Be(e,this.container),o=s.x,l=s.y,u=i.getState(),d=i.getPreviousState();this.isMoving?i.animate({x:u.x+this.settings.inertiaRatio*(u.x-d.x),y:u.y+this.settings.inertiaRatio*(u.y-d.y)},{duration:this.settings.inertiaDuration,easing:"quadraticOut"}):(this.lastMouseX!==o||this.lastMouseY!==l)&&i.setState({x:u.x,y:u.y}),this.isMoving=!1,setTimeout(function(){var c=a.draggedEvents>0;a.draggedEvents=0;var h=a.renderer.getSetting("hideEdgesOnMove")||a.renderer.getSetting("hideLabelsOnMove");c&&h&&a.renderer.refresh()},0),this.emit("mouseup",Qe(e,this.container)),(e.target===this.container||e.composedPath()[0]===this.container)&&this.handleClick(e)}}},{key:"handleMove",value:function(e){var a=this;if(!(!this.enabled||Zt(e))){var i=Qe(e,this.container);if(this.emit("mousemovebody",i),(e.target===this.container||e.composedPath()[0]===this.container)&&this.emit("mousemove",i),this.isMouseDown&&this.draggedEvents++,!i.sigmaDefaultPrevented){if(this.isMouseDown){this.isMoving=!0,typeof this.movingTimeout=="number"&&clearTimeout(this.movingTimeout),this.movingTimeout=window.setTimeout(function(){a.movingTimeout=null,a.isMoving=!1},this.settings.dragTimeout);var s=this.renderer.getCamera(),o=Be(e,this.container),l=o.x,u=o.y,d=this.renderer.viewportToFramedGraph({x:this.lastMouseX,y:this.lastMouseY}),c=this.renderer.viewportToFramedGraph({x:l,y:u}),h=d.x-c.x,g=d.y-c.y,v=s.getState(),_=v.x+h,m=v.y+g;this.isPanningStage||(this.isPanningStage=!0,this.renderer._setPanning(!0)),s.setState({x:_,y:m}),this.lastMouseX=l,this.lastMouseY=u,e.preventDefault(),e.stopPropagation()}if(this.isRightMouseDown){var f=Be(e,this.container),b=f.x,y=f.y,p=this.container.offsetWidth/2,x=this.container.offsetHeight/2,T=Math.atan2(y-x,b-p),w=T-this.startRotationAngle,A=this.renderer.getCamera();A.setState({angle:this.startCameraAngle+w}),e.preventDefault(),e.stopPropagation()}}}}},{key:"handleLeave",value:function(e){Zt(e)||this.emit("mouseleave",Qe(e,this.container))}},{key:"handleEnter",value:function(e){Zt(e)||this.emit("mouseenter",Qe(e,this.container))}},{key:"handleWheel",value:function(e){var a=this,i=this.renderer.getCamera();if(!(!this.enabled||!i.enabledZooming)){var s=th(e,this.container);if(this.emit("wheel",s),!s.sigmaDefaultPrevented){var o=this.settings.gestureTarget;if(o!=="page"){if(o==="shared"&&!e.ctrlKey&&!e.metaKey){this.renderer._showGestureHint("wheel");return}var l=Xo(e);if(l){e.preventDefault(),e.stopPropagation();var u=i.getState().ratio,d=l>0?1/this.settings.zoomingRatio:this.settings.zoomingRatio,c=i.getBoundedRatio(u*d),h=l>0?1:-1,g=Date.now();if(u!==c&&!(this.currentWheelDirection===h&&this.lastWheelTriggerTime&&g-this.lastWheelTriggerTime<this.settings.zoomDuration/5)){var v=++this.lastWheelAnimationId;i.animate(this.renderer.getViewportZoomedState(Be(e,this.container),c),{easing:"quadraticOut",duration:this.settings.zoomDuration}).then(function(){a.lastWheelAnimationId===v&&(a.currentWheelDirection=0)}),this.currentWheelDirection=h,this.lastWheelTriggerTime=g}}}}}}},{key:"setSettings",value:function(e){this.settings=e}}])})(Yo),oh=["dragTimeout","gestureTarget","inertiaDuration","inertiaRatio","doubleClickTimeout","doubleClickZoomingRatio","doubleClickZoomingDuration","tapMoveTolerance"],sh=oh.reduce(function(r,n){return K(K({},r),{},L({},n,Zr[n]))},{}),lh=(function(r){function n(t,e){var a;return ye(this,n),a=Fe(this,n,[t,e]),L(a,"enabled",!0),L(a,"isMoving",!1),L(a,"hasMoved",!1),L(a,"isPanningStage",!1),L(a,"isZoomingStage",!1),L(a,"touchMode",0),L(a,"startTouchesPositions",[]),L(a,"lastTouches",[]),L(a,"lastTap",null),L(a,"settings",sh),a.handleStart=a.handleStart.bind(a),a.handleLeave=a.handleLeave.bind(a),a.handleMove=a.handleMove.bind(a),t.addEventListener("touchstart",a.handleStart,{capture:!1}),t.addEventListener("touchcancel",a.handleLeave,{capture:!1}),document.addEventListener("touchend",a.handleLeave,{capture:!1,passive:!1}),document.addEventListener("touchmove",a.handleMove,{capture:!1,passive:!1}),a}return Ne(n,r),xe(n,[{key:"kill",value:function(){var e=this.container;e.removeEventListener("touchstart",this.handleStart),e.removeEventListener("touchcancel",this.handleLeave),document.removeEventListener("touchend",this.handleLeave),document.removeEventListener("touchmove",this.handleMove)}},{key:"getDimensions",value:function(){return{width:this.container.offsetWidth,height:this.container.offsetHeight}}},{key:"doesCapture",value:function(e){var a=this.settings.gestureTarget;return a==="graph"?!0:a==="page"?!1:e>=2}},{key:"syncStageFlags",value:function(){var e=this.touchMode===1&&this.hasMoved,a=this.touchMode===2;e!==this.isPanningStage&&(this.isPanningStage=e,this.renderer._setPanning(e)),a!==this.isZoomingStage&&(this.isZoomingStage=a,this.renderer._setZooming(a))}},{key:"handleStart",value:function(e){var a=this;if(this.enabled){var i=Dn(e.touches);if(this.touchMode=i.length,this.startCameraState=this.renderer.getCamera().getState(),this.startTouchesPositions=i.map(function(g){return Be(g,a.container)}),this.touchMode===2){var s=De(this.startTouchesPositions,2),o=s[0],l=o.x,u=o.y,d=s[1],c=d.x,h=d.y;this.startTouchesAngle=Math.atan2(h-u,c-l),this.startTouchesDistance=Math.sqrt(Math.pow(c-l,2)+Math.pow(h-u,2))}this.syncStageFlags(),this.emit("touchdown",Kt(e,this.lastTouches,this.container)),this.lastTouches=i,this.lastTouchesPositions=this.startTouchesPositions,e.cancelable&&(this.doesCapture(e.touches.length)||this.renderer._hasNodeDrag())&&e.preventDefault()}}},{key:"handleLeave",value:function(e){if(!(!this.enabled||!this.startTouchesPositions.length)){switch(e.cancelable&&this.doesCapture(this.touchMode)&&e.preventDefault(),this.movingTimeout&&(this.isMoving=!1,clearTimeout(this.movingTimeout)),this.touchMode){case 2:if(e.touches.length===1){this.handleStart(e);break}case 1:if(this.isMoving){var a=this.renderer.getCamera(),i=a.getState(),s=a.getPreviousState();a.animate({x:i.x+this.settings.inertiaRatio*(i.x-s.x),y:i.y+this.settings.inertiaRatio*(i.y-s.y)},{duration:this.settings.inertiaDuration,easing:"quadraticOut"})}this.hasMoved=!1,this.isMoving=!1,this.touchMode=0;break}if(this.syncStageFlags(),this.emit("touchup",Kt(e,this.lastTouches,this.container)),!e.touches.length){var o=Be(this.lastTouches[0],this.container),l=this.startTouchesPositions[0],u=Math.pow(o.x-l.x,2)+Math.pow(o.y-l.y,2);if(!e.touches.length&&u<Math.pow(this.settings.tapMoveTolerance,2))if(this.lastTap&&Date.now()-this.lastTap.time<this.settings.doubleClickTimeout){var d=Kt(e,this.lastTouches,this.container);if(this.emit("doubletap",d),this.lastTap=null,!d.sigmaDefaultPrevented&&this.settings.gestureTarget!=="page"){var c=this.renderer.getCamera(),h=c.getBoundedRatio(c.getState().ratio/this.settings.doubleClickZoomingRatio);c.animate(this.renderer.getViewportZoomedState(o,h),{easing:"quadraticInOut",duration:this.settings.doubleClickZoomingDuration})}}else{var g=Kt(e,this.lastTouches,this.container);this.emit("tap",g),this.lastTap={time:Date.now(),position:g.touches[0]||g.previousTouches[0]}}}this.lastTouches=Dn(e.touches),this.startTouchesPositions=[]}}},{key:"handleMove",value:function(e){var a=this;if(!(!this.enabled||!this.startTouchesPositions.length)){var i=this.doesCapture(e.touches.length);i&&e.preventDefault();var s=Dn(e.touches),o=s.map(function(H){return Be(H,a.container)}),l=this.lastTouches;this.lastTouches=s,this.lastTouchesPositions=o;var u=Kt(e,l,this.container);if(this.emit("touchmove",u),!u.sigmaDefaultPrevented&&(this.hasMoved||(this.hasMoved=o.some(function(H,N){var q=a.startTouchesPositions[N];return q&&(H.x!==q.x||H.y!==q.y)})),!!this.hasMoved)){if(!i){this.settings.gestureTarget==="shared"&&this.renderer._showGestureHint("touch");return}this.isMoving=!0,this.syncStageFlags(),this.movingTimeout&&clearTimeout(this.movingTimeout),this.movingTimeout=window.setTimeout(function(){a.isMoving=!1},this.settings.dragTimeout);var d=this.renderer.getCamera(),c=this.startCameraState,h=this.renderer.getSetting("stagePadding");switch(this.touchMode){case 1:{var g=this.renderer.viewportToFramedGraph((this.startTouchesPositions||[])[0]),v=g.x,_=g.y,m=this.renderer.viewportToFramedGraph(o[0]),f=m.x,b=m.y;d.setState({x:c.x+v-f,y:c.y+_-b});break}case 2:{var y={x:.5,y:.5,angle:0,ratio:1},p=o[0],x=p.x,T=p.y,w=o[1],A=w.x,C=w.y,R=Math.atan2(C-T,A-x)-this.startTouchesAngle,G=Math.hypot(C-T,A-x)/this.startTouchesDistance,D=d.getBoundedRatio(c.ratio/G);y.ratio=D,y.angle=c.angle+R;var S=this.getDimensions(),z=this.renderer.viewportToFramedGraph((this.startTouchesPositions||[])[0],{cameraState:c}),M=Math.min(S.width,S.height)-2*h,P=M/S.width,E=M/S.height,I=D/M,F=x-M/2/P,B=T-M/2/E,V=oo({x:F,y:B},y.angle);F=V.x,B=V.y,y.x=z.x-F*I,y.y=z.y+B*I,d.setState(y);break}}}}}},{key:"setSettings",value:function(e){this.settings=e}}])})(Yo),uh=(function(){function r(n,t,e,a){ye(this,r),L(this,"pendingNode",null),L(this,"session",null),this.graph=n,this.viewportToGraph=t,this.setNodesState=e,this.emit=a}return xe(r,[{key:"start",value:function(t,e,a,i,s){var o=a(t),l=!1;if(this.emit("nodeDragStart",{node:t,allDraggedNodes:o,event:e,preventSigmaDefault:function(){l=!0}}),l)return!1;var u=new Map,d=$(o),c;try{for(d.s();!(c=d.n()).done;){var h=c.value;u.set(h,{x:this.graph.getNodeAttribute(h,i),y:this.graph.getNodeAttribute(h,s)})}}catch(g){d.e(g)}finally{d.f()}return this.session={node:t,allNodes:o,startPosition:this.viewportToGraph(e),startNodePositions:u,xAttr:i,yAttr:s},this.setNodesState(o,{isDragged:!0}),!0}},{key:"applyMove",value:function(t,e){var a=this.session,i=a.allNodes,s=a.startNodePositions,o=a.startPosition,l=a.xAttr,u=a.yAttr,d=this.viewportToGraph(t),c={x:d.x-o.x,y:d.y-o.y},h=$(i),g;try{for(h.s();!(g=h.n()).done;){var v=g.value,_=s.get(v);if(!(!_||!this.graph.hasNode(v))){var m={x:_.x+c.x,y:_.y+c.y};e?this.graph.mergeNodeAttributes(v,e(m,v)):(this.graph.setNodeAttribute(v,l,m.x),this.graph.setNodeAttribute(v,u,m.y))}}}catch(f){h.e(f)}finally{h.f()}}},{key:"end",value:function(){if(this.pendingNode=null,!this.session)return null;var t=this.session,e=t.node,a=t.allNodes;return this.setNodesState(a,{isDragged:!1}),this.session=null,{node:e,allNodes:a}}},{key:"removeNode",value:function(t){t===this.pendingNode&&(this.pendingNode=null),this.session&&(this.session.node===t?(this.setNodesState(this.session.allNodes,{isDragged:!1}),this.session=null):this.session.allNodes.includes(t)&&(this.session.allNodes=this.session.allNodes.filter(function(e){return e!==t}),this.session.startNodePositions.delete(t)))}},{key:"clear",value:function(){this.pendingNode=null,this.session=null}}])})();function mi(r,n){return r<n?"".concat(r,"\0").concat(n):"".concat(n,"\0").concat(r)}var dh=(function(){function r(n,t){ye(this,r),L(this,"groups",new Map),L(this,"edgeToGroupKey",new Map),this.graph=n,this.onGroupChanged=t}return xe(r,[{key:"getGroupKey",value:function(t){return mi(this.graph.source(t),this.graph.target(t))}},{key:"sortGroup",value:function(t,e){var a=this,i=e.split("\0")[0];t.sort(function(s,o){var l=a.graph.source(s)===i||!a.graph.isDirected(s)?0:1,u=a.graph.source(o)===i||!a.graph.isDirected(o)?0:1;return l-u})}},{key:"register",value:function(t){var e=this.getGroupKey(t),a=this.groups.get(e);a||(a=[],this.groups.set(e,a)),a.includes(t)||a.push(t),this.edgeToGroupKey.set(t,e),a.length>1&&this.sortGroup(a,e),this.onGroupChanged(a,a.length)}},{key:"unregister",value:function(t){var e=this.edgeToGroupKey.get(t);if(e){this.edgeToGroupKey.delete(t);var a=this.groups.get(e);if(a){var i=a.indexOf(t);i!==-1&&a.splice(i,1),a.length===0?this.groups.delete(e):this.onGroupChanged(a,a.length)}}}},{key:"getGroup",value:function(t){var e,a=this.edgeToGroupKey.get(t);return a?(e=this.groups.get(a))!==null&&e!==void 0?e:[]:[]}},{key:"getSiblings",value:function(t){return this.getGroup(t).filter(function(e){return e!==t})}},{key:"rebuild",value:function(){var t=this;this.groups.clear(),this.edgeToGroupKey.clear(),this.graph.forEachEdge(function(l,u,d,c){var h=mi(d,c),g=t.groups.get(h);g||(g=[],t.groups.set(h,g)),g.push(l),t.edgeToGroupKey.set(l,h)});var e=$(this.groups),a;try{for(e.s();!(a=e.n()).done;){var i=De(a.value,2),s=i[0],o=i[1];o.length>1&&this.sortGroup(o,s),this.onGroupChanged(o,o.length)}}catch(l){e.e(l)}finally{e.f()}}},{key:"clear",value:function(){this.groups.clear(),this.edgeToGroupKey.clear()}}])})();function bi(r,n){var t;if(r===!1||r==="extend"||r==="separate")return r;var e=r[n];return e!==void 0?e:(t=r.default)!==null&&t!==void 0?t:!1}function yi(r){return r===!1?!1:r==="extend"||r==="separate"?!0:Object.values(r).some(function(n){return n==="extend"||n==="separate"})}function xi(r){return r==="separate"?!0:r===!1||r==="extend"?!1:r.default==="separate"?!0:Object.values(r).includes("separate")}var Me={node:{parent:null,eventSuffix:"Node",payloadKey:"node",isEnabled:function(){return!0},writesPickingThisFrame:function(){return!0},setHover:function(n,t,e){return n.setNodeState(t,{isHovered:e})},getCursor:function(n,t){var e;return(e=n.nodeDataCache[t])===null||e===void 0?void 0:e.cursor},isHitValid:function(n,t){var e;return((e=n.nodeDataCache[t])===null||e===void 0?void 0:e.visibility)!=="hidden"}},edge:{parent:null,eventSuffix:"Edge",payloadKey:"edge",isEnabled:function(n){return!!n.settings.enableEdgeEvents},writesPickingThisFrame:function(n){return!!n.settings.enableEdgeEvents},setHover:function(n,t,e){return n.setEdgeState(t,{isHovered:e})},getCursor:function(n,t){var e;return(e=n.edgeDataCache[t])===null||e===void 0?void 0:e.cursor}},nodeLabel:{parent:"node",eventSuffix:"NodeLabel",payloadKey:"node",isEnabled:function(n){return xi(n.settings.nodeLabelEvents)},writesPickingThisFrame:function(n){return yi(n.settings.nodeLabelEvents)},setHover:function(n,t,e){return n.setNodeState(t,{isLabelHovered:e})},getCursor:function(n,t){var e;return(e=n.nodeDataCache[t])===null||e===void 0?void 0:e.labelCursor},resolveForVerb:function(n,t,e){var a=bi(e.settings.nodeLabelEvents,t);return a===!1?null:a==="extend"?{kind:"node",key:n.key}:n}},edgeLabel:{parent:"edge",eventSuffix:"EdgeLabel",payloadKey:"edge",isEnabled:function(n){return xi(n.settings.edgeLabelEvents)},writesPickingThisFrame:function(n){return yi(n.settings.edgeLabelEvents)},setHover:function(n,t,e){return n.setEdgeState(t,{isLabelHovered:e})},getCursor:function(n,t){var e;return(e=n.edgeDataCache[t])===null||e===void 0?void 0:e.labelCursor},resolveForVerb:function(n,t,e){var a=bi(e.settings.edgeLabelEvents,t);return a===!1?null:a==="extend"?{kind:"edge",key:n.key}:n}}},yt=["node","edge","nodeLabel","edgeLabel"];function ch(){return{lookup:[null],idsByKind:{node:new Map,edge:new Map,nodeLabel:new Map,edgeLabel:new Map},nextId:1}}function mt(r,n,t){var e;return(e=r.idsByKind[n].get(t))!==null&&e!==void 0?e:0}function Tn(r,n){var t=$(yt),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;if(a===n||Me[a].parent===n){var i=$(r.idsByKind[a].values()),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;r.lookup[o]=null}}catch(h){i.e(h)}finally{i.f()}r.idsByKind[a]=new Map}}}catch(h){t.e(h)}finally{t.f()}var l=1,u=$(yt),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;if(c===n)break;l+=r.idsByKind[c].size}}catch(h){u.e(h)}finally{u.f()}r.nextId=l}function _i(r,n,t){var e=r.nextId++;return r.idsByKind[n].set(t,e),r.lookup[e]={kind:n,key:t},e}function Ti(r,n,t){for(var e=0,a=Cn(n);e<a.length;e++){var i=a[e],s=r.idsByKind[i].get(t);s!==void 0&&(r.lookup[s]=null,r.idsByKind[i].delete(t))}}function hh(r,n){var t=$(yt),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;if(Me[a].parent!==null){var i=$(r.idsByKind[a].values()),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;r.lookup[o]=null}}catch(x){i.e(x)}finally{i.f()}r.idsByKind[a]=new Map}}}catch(x){t.e(x)}finally{t.f()}r.nextId=1;var l=$(yt),u;try{for(l.s();!(u=l.n()).done;){var d=u.value;if(Me[d].parent===null){var c=$(r.idsByKind[d].values()),h;try{for(c.s();!(h=c.n()).done;){var g=h.value;g>=r.nextId&&(r.nextId=g+1)}}catch(x){c.e(x)}finally{c.f()}}}}catch(x){l.e(x)}finally{l.f()}var v=$(yt),_;try{for(v.s();!(_=v.n()).done;){var m=_.value,f=Me[m];if(!(f.parent===null||!f.isEnabled(n))){var b=$(r.idsByKind[f.parent].keys()),y;try{for(b.s();!(y=b.n()).done;){var p=y.value;r.idsByKind[m].set(p,r.nextId),r.lookup[r.nextId]={kind:m,key:p},r.nextId++}}catch(x){b.e(x)}finally{b.f()}}}}catch(x){v.e(x)}finally{v.f()}}function fh(r,n){var t=$(yt),e;try{for(t.s();!(e=t.n()).done;){var a=e.value,i=r[a],s=n[a];if(i!==s){if(i.size!==s.size)return!1;var o=$(i),l;try{for(o.s();!(l=o.n()).done;){var u=De(l.value,2),d=u[0],c=u[1];if(s.get(d)!==c)return!1}}catch(h){o.e(h)}finally{o.f()}}}}catch(h){t.e(h)}finally{t.f()}return!0}function Si(r,n,t){Me[n.kind].setHover(r,n.key,t)}function gh(r,n){return Me[n.kind].getCursor(r,n.key)}function nn(r,n){return"".concat(n).concat(Me[r].eventSuffix)}function rn(r,n){return K(K({},n),{},L({},Me[r.kind].payloadKey,r.key))}function vh(r,n,t){var e=Me[n.kind].resolveForVerb;return e?e(n,t,r):n}function ph(r,n){var t=Me[n.kind].isHitValid;return t?t(r,n.key):!0}function Cn(r){return yt.filter(function(n){return n===r||Me[n].parent===r})}function Ko(r,n,t){return n&&(n=vh(r,n,t)),n&&!ph(r,n)&&(n=null),n}function pr(r,n,t){var e=t==="wheel"?r.stateManager.hovered:r.getHitAtPosition(n);return Ko(r,e,t)}function mh(r,n){return!r||!n?r===n:r.kind===n.kind&&r.key===n.key}function Zo(r,n,t){var e={event:t,preventSigmaDefault:function(){return t.preventSigmaDefault()}},a=r.dragManager.session,i=a?{kind:"node",key:a.node}:Ko(r,n,"enter"),s=r.stateManager,o=s.hovered;mh(o,i)||(o&&(Si(r,o,!1),r.emit(nn(o.kind,"leave"),rn(o,e))),s.setHovered(i),i&&(Si(r,i,!0),r.emit(nn(i.kind,"enter"),rn(i,e))),r.updateContainerCursor())}function bh(r,n,t,e){e.handleResize=function(){return r.scheduleRefresh()},window.addEventListener("resize",e.handleResize),e.handleMove=function(i){r.hoverResolver.pointerMoved(ht(i))},e.handleMoveBody=function(i){var s=ht(i),o=r.dragManager;if(o.pendingNode&&!o.session){var l=r.nodeStyleAnalysis,u=l.xAttribute,d=l.yAttribute,c=r.settings;o.start(o.pendingNode,s,c.getDraggedNodes,u||"x",d||"y"),o.pendingNode=null}o.session&&(o.applyMove(s,r.settings.dragPositionToAttributes),r.emit("nodeDrag",{node:o.session.node,allDraggedNodes:o.session.allNodes,event:s}),s.preventSigmaDefault()),r.emit("moveBody",{event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}})},e.handleLeave=function(i){var s=ht(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}};r.hoverResolver.pointerLeft(),Zo(r,null,s),r.emit("leaveStage",o)},e.handleEnter=function(i){var s=ht(i);r.emit("enterStage",{event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}})};var a=function(s){return function(o){var l=ht(o),u={event:l,preventSigmaDefault:function(){return l.preventSigmaDefault()}},d=pr(r,l,s);if(d){r.emit(nn(d.kind,s),rn(d,u));return}r.emit("".concat(s,"Stage"),u)}};e.handleClick=a("click"),e.handleRightClick=a("rightClick"),e.handleDoubleClick=a("doubleClick"),e.handleWheel=a("wheel"),e.handleDown=function(i){var s=ht(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}},l=pr(r,s,"down");if(l){l.kind==="node"&&r.settings.enableNodeDrag&&(r.dragManager.pendingNode=l.key),r.emit(nn(l.kind,"down"),rn(l,o));return}r.emit("downStage",o)},e.handleUp=function(i){var s=ht(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}},l=r.dragManager.end();l&&r.emit("nodeDragEnd",K({node:l.node,allDraggedNodes:l.allNodes},o));var u=pr(r,s,"up");if(u){r.emit(nn(u.kind,"up"),rn(u,o));return}r.emit("upStage",o)},n.on("mousemove",e.handleMove),n.on("mousemovebody",e.handleMoveBody),n.on("click",e.handleClick),n.on("rightClick",e.handleRightClick),n.on("doubleClick",e.handleDoubleClick),n.on("wheel",e.handleWheel),n.on("mousedown",e.handleDown),n.on("mouseup",e.handleUp),n.on("mouseleave",e.handleLeave),n.on("mouseenter",e.handleEnter),t.on("touchdown",e.handleDown),t.on("touchdown",e.handleMove),t.on("touchup",e.handleUp),t.on("touchmove",e.handleMove),t.on("tap",e.handleClick),t.on("doubletap",e.handleDoubleClick),t.on("touchmove",e.handleMoveBody)}function yh(r,n){var t=r.graph,e=new Set(["x","y","zIndex","type"]);n.eachNodeAttributesUpdatedGraphUpdate=function(a){var i,s=(i=a.hints)===null||i===void 0?void 0:i.attributes,o=!s||s.some(function(l){return e.has(l)});r.refresh({partialGraph:{nodes:t.nodes()},skipIndexation:!o,schedule:!0})},n.eachEdgeAttributesUpdatedGraphUpdate=function(a){var i,s=(i=a.hints)===null||i===void 0?void 0:i.attributes,o=s&&["zIndex","type"].some(function(l){return s?.includes(l)});r.refresh({partialGraph:{edges:t.edges()},skipIndexation:!o,schedule:!0})},n.addNodeGraphUpdate=function(a){r.refresh({partialGraph:{nodes:[a.key]},skipIndexation:!1,schedule:!0})},n.updateNodeGraphUpdate=function(a){r.refresh({partialGraph:{nodes:[a.key]},skipIndexation:!1,schedule:!0})},n.dropNodeGraphUpdate=function(a){r.removeNode(a.key),r.scheduleProcess()},n.addEdgeGraphUpdate=function(a){var i=a.key;r.markNodesDirty([a.source,a.target]),r.edgeGroups.register(i);var s=r.edgeGroups.getSiblings(i);r.refresh({partialGraph:{edges:[i].concat(oe(s))},schedule:!0})},n.updateEdgeGraphUpdate=function(a){r.refresh({partialGraph:{edges:[a.key]},skipIndexation:!1,schedule:!0})},n.dropEdgeGraphUpdate=function(a){var i=a.key;r.markNodesDirty([a.source,a.target]);var s=r.edgeGroups.getSiblings(i);r.edgeGroups.unregister(i),r.removeEdge(i);var o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;r.addEdge(u)}}catch(d){o.e(d)}finally{o.f()}r.scheduleProcess()},n.clearEdgesGraphUpdate=function(){r.clearEdgeState(),r.clearEdgeIndices(),r.refresh({schedule:!0})},n.clearGraphUpdate=function(){r.clearEdgeState(),r.clearNodeState(),r.clearEdgeIndices(),r.clearNodeIndices(),r.refresh({schedule:!0})},t.on("nodeAdded",n.addNodeGraphUpdate),t.on("nodeDropped",n.dropNodeGraphUpdate),t.on("nodeAttributesUpdated",n.updateNodeGraphUpdate),t.on("eachNodeAttributesUpdated",n.eachNodeAttributesUpdatedGraphUpdate),t.on("edgeAdded",n.addEdgeGraphUpdate),t.on("edgeDropped",n.dropEdgeGraphUpdate),t.on("edgeAttributesUpdated",n.updateEdgeGraphUpdate),t.on("eachEdgeAttributesUpdated",n.eachEdgeAttributesUpdatedGraphUpdate),t.on("edgesCleared",n.clearEdgesGraphUpdate),t.on("cleared",n.clearGraphUpdate)}function xh(r,n){r.removeListener("nodeAdded",n.addNodeGraphUpdate),r.removeListener("nodeDropped",n.dropNodeGraphUpdate),r.removeListener("nodeAttributesUpdated",n.updateNodeGraphUpdate),r.removeListener("eachNodeAttributesUpdated",n.eachNodeAttributesUpdatedGraphUpdate),r.removeListener("edgeAdded",n.addEdgeGraphUpdate),r.removeListener("edgeDropped",n.dropEdgeGraphUpdate),r.removeListener("edgeAttributesUpdated",n.updateEdgeGraphUpdate),r.removeListener("eachEdgeAttributesUpdated",n.eachEdgeAttributesUpdatedGraphUpdate),r.removeListener("edgesCleared",n.clearEdgesGraphUpdate),r.removeListener("cleared",n.clearGraphUpdate)}var _h={x:.5,y:.5,angle:0,ratio:1},Th=8,Sh=.001;function Eh(r){var n=r.coords,t=r.nodeData,e=r.dimensions,a=r.stagePadding,i=r.zoomToSizeRatioFunction,s=r.itemSizesReference,o=r.fitLabels,l=r.nodeLabelBox,u=Object.keys(n);if(!u.length)return r.extent;for(var d=i(1)||1,c=s==="positions",h=e.width,g=e.height,v=r.extent,_=0;_<Th;_++){for(var m=Ar(v),f={width:v.x[1]-v.x[0]||1,height:v.y[1]-v.y[0]||1},b=vt(_h,e,f,a),y=Ei(b,m({x:0,y:0}),h,g),p=Ei(b,m({x:1,y:0}),h,g),x=Math.hypot(p.x-y.x,p.y-y.y)||1,T=1/0,w=-1/0,A=1/0,C=-1/0,R=0,G=u.length;R<G;R++){var D=u[R],S=t[D],z=S.size/d*(c?x:1),M=-z,P=z,E=-z,I=z;if(o){var F=l(S,z);F&&(F.minX<M&&(M=F.minX),F.maxX>P&&(P=F.maxX),F.minY<E&&(E=F.minY),F.maxY>I&&(I=F.maxY))}var B=n[D],V=B.x,H=B.y;T=Math.min(T,V+M/x),w=Math.max(w,V+P/x),A=Math.min(A,H-I/x),C=Math.max(C,H-E/x)}var N={x:[T,w],y:[A,C]},q=Math.max(N.x[1]-N.x[0],N.y[1]-N.y[0])||1,X=Math.max(Math.abs(N.x[0]-v.x[0]),Math.abs(N.x[1]-v.x[1]),Math.abs(N.y[0]-v.y[0]),Math.abs(N.y[1]-v.y[1]));if(v=N,X/q<Sh)break}return v}function Ei(r,n,t,e){var a=an(r,n);return{x:(1+a.x)*t/2,y:(1-a.y)*e/2}}var wh=typeof navigator<"u"&&/Mac|iP(hone|ad|od)/.test(navigator.platform),Ah=1500,Rh=`.sigma-gesture-hint {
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
}`;function wi(r){var n,t,e=on("style");e.textContent=r,document.head.appendChild(e);var a=((n=(t=e.sheet)===null||t===void 0?void 0:t.cssRules.length)!==null&&n!==void 0?n:0)>0;return e.remove(),a}var ft=null;function Dh(){return ft===null&&(ft=Rh,wi("@scope {}")&&(ft=`@scope {
`.concat(ft,`
}`)),wi("@layer sigma-gesture-hint {}")&&(ft=`@layer sigma-gesture-hint {
`.concat(ft,`
}`))),ft}var Ch=(function(){function r(n){ye(this,r),L(this,"hideTimeout",null),this.styleElement=on("style"),this.styleElement.textContent=Dh(),n.appendChild(this.styleElement),this.element=on("div",{opacity:"0"},{class:"sigma-gesture-hint"}),n.appendChild(this.element)}return xe(r,[{key:"show",value:function(t,e){var a=this,i=t==="touch"?e.sharedGestureTouchMessage:wh?e.sharedGestureAppleWheelMessage:e.sharedGestureWheelMessage;i&&(this.element.textContent=i,this.element.style.opacity="1",typeof this.hideTimeout=="number"&&clearTimeout(this.hideTimeout),this.hideTimeout=window.setTimeout(function(){a.hideTimeout=null,a.element.style.opacity="0"},Ah))}},{key:"kill",value:function(){typeof this.hideTimeout=="number"&&clearTimeout(this.hideTimeout),this.styleElement.remove(),this.element.remove()}}])})(),kh=(function(){function r(n){ye(this,r),L(this,"readBuffer",null),L(this,"fence",null),L(this,"result",new Uint8Array(4)),L(this,"generation",0),L(this,"readGeneration",0),L(this,"lastEvent",null),L(this,"active",!1),L(this,"dirty",!1),L(this,"rafId",null),L(this,"killed",!1),this.options=n}return xe(r,[{key:"pointerMoved",value:function(t){this.lastEvent=t,this.active=!0,!this.options.isRenderPending()&&this.request()}},{key:"pointerLeft",value:function(){this.active=!1,this.dirty=!1}},{key:"frameRendered",value:function(){this.request()}},{key:"invalidate",value:function(){this.generation++}},{key:"request",value:function(){if(!(this.killed||!this.active||!this.lastEvent)){if(this.fence){this.dirty=!0;return}this.startRead()}}},{key:"startRead",value:function(){var t=this.options,e=t.gl,a=t.getFrameBuffer,i=t.getPixelRatio,s=t.getDownSizingRatio;this.readGeneration=this.generation;var o=this.lastEvent,l=so(e,o.x,o.y,i(),s()),u=De(l,2),d=u[0],c=u[1];this.readBuffer||(this.readBuffer=e.createBuffer()),e.bindFramebuffer(e.FRAMEBUFFER,a()),e.bindBuffer(e.PIXEL_PACK_BUFFER,this.readBuffer),e.bufferData(e.PIXEL_PACK_BUFFER,4,e.STREAM_READ),e.readPixels(d,c,1,1,e.RGBA,e.UNSIGNED_BYTE,0),e.bindBuffer(e.PIXEL_PACK_BUFFER,null),e.bindFramebuffer(e.FRAMEBUFFER,null),this.fence=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0),e.flush(),this.schedulePoll(o)}},{key:"schedulePoll",value:function(t){var e=this;this.rafId=requestAnimationFrame(function(){e.rafId=null,e.poll(t)})}},{key:"poll",value:function(t){var e=this.options,a=e.gl,i=e.onIndex;if(!(this.killed||!this.fence)){var s=a.clientWaitSync(this.fence,0,0);if(s===a.TIMEOUT_EXPIRED){this.schedulePoll(t);return}if(a.deleteSync(this.fence),this.fence=null,s!==a.WAIT_FAILED&&this.readGeneration===this.generation){a.bindBuffer(a.PIXEL_PACK_BUFFER,this.readBuffer),a.getBufferSubData(a.PIXEL_PACK_BUFFER,0,this.result),a.bindBuffer(a.PIXEL_PACK_BUFFER,null);var o=De(this.result,4),l=o[0],u=o[1],d=o[2],c=o[3];this.active&&i(co(l,u,d,c),t)}this.dirty&&(this.dirty=!1,this.active&&this.lastEvent&&!this.options.isRenderPending()&&this.startRead())}}},{key:"reset",value:function(){this.rafId!==null&&cancelAnimationFrame(this.rafId),this.rafId=null,this.fence=null,this.readBuffer=null,this.dirty=!1}},{key:"kill",value:function(){this.killed=!0,this.rafId!==null&&cancelAnimationFrame(this.rafId),this.rafId=null;var t=this.options.gl;this.fence&&t.deleteSync(this.fence),this.fence=null,this.readBuffer&&t.deleteBuffer(this.readBuffer),this.readBuffer=null}}])})(),Ai=(function(){function r(n,t){ye(this,r),this.key=n,this.size=t}return xe(r,null,[{key:"compare",value:function(t,e){return t.size>e.size?-1:t.size<e.size||t.key>e.key?1:-1}}])})(),Sn=(function(){function r(){ye(this,r),L(this,"width",0),L(this,"height",0),L(this,"cellSize",0),L(this,"columns",0),L(this,"rows",0),L(this,"cells",{})}return xe(r,[{key:"resizeAndClear",value:function(t,e){this.width=t.width,this.height=t.height,this.cellSize=e,this.columns=Math.ceil(t.width/e),this.rows=Math.ceil(t.height/e),this.cells={}}},{key:"getIndex",value:function(t){var e=Math.floor(t.x/this.cellSize),a=Math.floor(t.y/this.cellSize);return a*this.columns+e}},{key:"add",value:function(t,e,a){var i=new Ai(t,e),s=this.getIndex(a),o=this.cells[s];o||(o=[],this.cells[s]=o),o.push(i)}},{key:"organize",value:function(){for(var t in this.cells){var e=this.cells[t];e.sort(Ai.compare)}}},{key:"getLabelsToDisplay",value:function(t,e,a){var i=this.cellSize*this.cellSize,s=i/t/t,o=s*e/i,l=Math.ceil(o),u=[];if(a)for(var d=Math.max(0,Math.floor(a.x1/this.cellSize)),c=Math.min(this.columns-1,Math.floor(a.x2/this.cellSize)),h=Math.max(0,Math.floor(a.y1/this.cellSize)),g=Math.min(this.rows-1,Math.floor(a.y2/this.cellSize)),v=h;v<=g;v++)for(var _=d;_<=c;_++){var m=v*this.columns+_,f=this.cells[m];if(f)for(var b=0;b<Math.min(l,f.length);b++)u.push(f[b].key)}else for(var y in this.cells)for(var p=this.cells[y],x=0;x<Math.min(l,p.length);x++)u.push(p[x].key);return u}}])})();function Lh(r){var n=r.graph,t=r.hoveredNode,e=r.highlightedNodes,a=r.displayedNodeLabels,i=new Set,s=new Set(e);t&&s.add(t);var o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;n.hasNode(u)&&n.forEachEdge(u,function(g){i.add(g)})}}catch(g){o.e(g)}finally{o.f()}var d=$(a),c;try{var h=function(){var v=c.value;if(s.has(v))return 1;n.forEachEdge(v,function(_,m,f,b){var y=f===v?b:f;a.has(y)&&i.add(_)})};for(d.s();!(c=d.n()).done;)h()}catch(g){d.e(g)}finally{d.f()}return Array.from(i)}var wt=150,At=50,Ph={both:0,node:1,label:2},Ih={over:0,above:1,below:2,auto:3},Ri=12,Fh=3,Nh=(function(){function r(n){ye(this,r),L(this,"labelGrid",new Sn),L(this,"edgeAnchorGrid",new Sn),L(this,"displayedNodeLabels",new Set),L(this,"displayedEdgeLabels",new Set),L(this,"edgeLabelCandidates",[]),L(this,"renderedNodeLabels",new Set),L(this,"labelSizeCache",new Map),L(this,"framePassPoints",new Float32Array(0)),L(this,"labelsDirty",!0),this.internals=n}return xe(r,[{key:"resetFrame",value:function(){this.displayedNodeLabels=new Set,this.renderedNodeLabels=new Set,this.labelSizeCache.clear()}},{key:"clearEdgeLabels",value:function(){this.displayedEdgeLabels=new Set}},{key:"resetLabelGrid",value:function(){this.labelGrid=new Sn,this.edgeAnchorGrid=new Sn}},{key:"processWebGLLabels",value:function(t){for(var e,a=this.internals,i=a.labelProgram,s=a.primitives,o=a.nodeDataCache,l=(s==null||(e=s.nodes)===null||e===void 0||(e=e.label)===null||e===void 0||(e=e.font)===null||e===void 0?void 0:e.family)||"sans-serif",u=new Map,d=0,c=t.length;d<c;d++){var h=t[d],g=o[h];if(!(g.visibility==="hidden"||!g.label)){var v=g.labelFont||l,_=u.get(v);_?_.push(g.label):u.set(v,[g.label])}}var m=$(u),f;try{for(m.s();!(f=m.n()).done;){var b=De(f.value,2),y=b[0],p=b[1],x=fr(y),T=x.family,w=x.weight,A=x.style,C=i.registerFont(T,w,A);i.ensureGlyphsReady(p,C)}}catch(R){m.e(R)}finally{m.f()}}},{key:"measureNodeLabel",value:function(t){var e,a;if(!t.label)return{width:0,height:0,textHeight:0};var i=this.internals,s=i.labelProgram,o=i.primitives,l=(e=t.labelSize)!==null&&e!==void 0?e:14,u=t.labelFont||(o==null||(a=o.nodes)===null||a===void 0||(a=a.label)===null||a===void 0||(a=a.font)===null||a===void 0?void 0:a.family)||"sans-serif",d="".concat(t.label,"|").concat(l,"|").concat(u);if(this.labelSizeCache.has(d))return this.labelSizeCache.get(d);var c=fr(u),h=c.family,g=c.weight,v=c.style,_=s.registerFont(h,g,v),m=s.measureLabel(t.label,l,_);return this.labelSizeCache.set(d,m),m}},{key:"nodeLabelBox",value:function(t,e){var a,i,s,o,l;if(t.visibility==="hidden"||t.labelVisibility==="hidden")return null;var u=this.measureNodeLabel(t),d=u.width,c=u.height,h=u.textHeight;if(!d)return null;var g=(a=(i=this.internals.primitives)===null||i===void 0||(i=i.nodes)===null||i===void 0||(i=i.label)===null||i===void 0?void 0:i.margin)!==null&&a!==void 0?a:sn,v=e+g,_=t.labelBackgroundColor?(s=t.labelBackgroundPadding)!==null&&s!==void 0?s:ti:0,m=d/2,f=c/2,b=m+_,y=f+_,p=h/2,x=0,T=0;switch((o=t.labelPosition)!==null&&o!==void 0?o:"right"){case"left":x=-(v+m);break;case"above":T=-(v+p);break;case"below":T=v+p;break;case"over":break;default:x=v+m}var w=(l=t.labelAngle)!==null&&l!==void 0?l:0,A=oo({x,y:T},w),C=A.x,R=A.y,G=Math.abs(Math.cos(w)),D=Math.abs(Math.sin(w)),S=G*b+D*y,z=D*b+G*y;return{minX:C-S,maxX:C+S,minY:R-z,maxY:R+z}}},{key:"computeDisplayedNodeLabels",value:function(){var t=this.internals.getCameraState(),e=this.internals.getDimensions(),a=e.width,i=e.height,s=this.internals.viewportToFramedGraph({x:-wt,y:-At}),o=this.internals.viewportToFramedGraph({x:a+wt,y:-At}),l=this.internals.viewportToFramedGraph({x:-wt,y:i+At}),u=this.internals.viewportToFramedGraph({x:a+wt,y:i+At}),d=Math.min(s.x,o.x,l.x,u.x),c=Math.max(s.x,o.x,l.x,u.x),h=Math.min(s.y,o.y,l.y,u.y),g=Math.max(s.y,o.y,l.y,u.y),v=vt({x:.5,y:.5,ratio:1,angle:0},{width:a,height:i},this.internals.getGraphDimensions(),this.internals.getStagePadding()),_=function(F){var B=an(v,F);return{x:(1+B.x)*a/2,y:(1-B.y)*i/2}},m=_({x:d,y:h}),f=_({x:c,y:h}),b=_({x:d,y:g}),y=_({x:c,y:g}),p={x1:Math.min(m.x,f.x,b.x,y.x),y1:Math.min(m.y,f.y,b.y,y.y),x2:Math.max(m.x,f.x,b.x,y.x),y2:Math.max(m.y,f.y,b.y,y.y)},x=this.internals,T=x.settings,w=x.nodeDataCache,A=x.nodesWithForcedLabels,C=this.labelGrid.getLabelsToDisplay(t.ratio,T.labelDensity,p);Ka(C,A);for(var R=0,G=C.length;R<G;R++){var D=C[R],S=w[D];if(!this.displayedNodeLabels.has(D)&&!(S.visibility==="hidden"||S.labelVisibility==="hidden")&&S.label&&!(S.x<d||S.x>c||S.y<h||S.y>g)){var z=this.internals.framedGraphToViewport(S),M=z.x,P=z.y,E=this.internals.scaleSize(S.size);!pt(S)&&E<T.labelRenderedSizeThreshold||M<-wt-E||M>a+wt+E||P<-At-E||P>i+At+E||this.displayedNodeLabels.add(D)}}}},{key:"buildFramePassPoints",value:function(){var t=this.internals,e=t.nodeDataCache,a=t.nodeDataTexture;if(!a)return{data:this.framePassPoints,count:0};var i=this.displayedNodeLabels.size*3;this.framePassPoints.length<i&&(this.framePassPoints=new Float32Array(i));var s=this.framePassPoints,o=0,l=$(this.displayedNodeLabels),u;try{for(l.s();!(u=l.n()).done;){var d,c,h=u.value,g=e[h];if(g){var v=a.getIndex(h);v<0||(s[o*3]=v,s[o*3+1]=(d=Jt[g.labelPosition||st.labelPosition])!==null&&d!==void 0?d:0,s[o*3+2]=(c=g.labelAngle)!==null&&c!==void 0?c:0,o++)}}}catch(_){l.e(_)}finally{l.f()}return{data:s,count:o}}},{key:"renderWebGLLabels",value:function(t,e){var a=this.internals,i=a.nodeDataCache,s=a.labelProgram,o=a.primitives,l=a.nodeDataTexture,u=[],d=$(this.displayedNodeLabels),c;try{for(d.s();!(c=d.n()).done;){var h=c.value;if(!this.renderedNodeLabels.has(h)){var g=i[h];e&&g.labelDepth!==e||(this.renderedNodeLabels.add(h),u.push(h))}}}catch(le){d.e(le)}finally{d.f()}if(u.length!==0){if(this.labelsDirty){for(var v,_,m,f=0,b=0,y=u.length;b<y;b++){var p=i[u[b]];f+=p.label.length}s.reallocate(f);for(var x=14,T=(v=o==null||(_=o.nodes)===null||_===void 0||(_=_.label)===null||_===void 0?void 0:_.margin)!==null&&v!==void 0?v:sn,w=st.labelPosition,A=(o==null||(m=o.nodes)===null||m===void 0||(m=m.label)===null||m===void 0||(m=m.font)===null||m===void 0?void 0:m.family)||"sans-serif",C=new Map,R=0,G=0,D=u.length;G<D;G++){var S,z,M,P,E=u[G],I=i[E],F=I.labelFont||A,B=C.get(F);if(B===void 0){var V=fr(F),H=V.family,N=V.weight,q=V.style;B=s.registerFont(H,N,q),C.set(F,B)}var X={text:I.label,x:I.x,y:I.y,size:(S=I.labelSize)!==null&&S!==void 0?S:x,color:I.labelColor,nodeSize:I.size,margin:T,position:(z=I.labelPosition)!==null&&z!==void 0?z:w,hidden:!1,forceLabel:pt(I),type:"default",zIndex:(M=I.zIndex)!==null&&M!==void 0?M:0,parentType:"node",parentKey:E,fontKey:B,labelAngle:(P=I.labelAngle)!==null&&P!==void 0?P:0,nodeIndex:l.getIndex(E)},se=s.processLabel(E,R,X);R+=se}s.invalidateBuffers()}s.render(t)}}},{key:"renderBackdrops",value:function(t,e){var a=this.internals,i=a.backdropProgram,s=a.nodeDataCache,o=a.nodesWithBackdrop,l=a.attachmentManager,u=a.pixelRatio,d=a.nodeDataTexture,c=[],h=$(o),g;try{for(h.s();!(g=h.n()).done;){var v,_=g.value,m=s[_];if(!(!m||m.visibility==="hidden")&&!(e&&m.depth!==e)){var f=(v=d?.getIndex(_))!==null&&v!==void 0?v:-1;f<0||c.push({key:_,nodeIndex:f})}}}catch(fe){h.e(fe)}finally{h.f()}if(c.length!==0){i.reallocate(c.length);for(var b=0;b<c.length;b++){var y,p,x,T,w,A,C,R,G=c[b],D=G.key,S=G.nodeIndex,z=s[D],M=this.displayedNodeLabels.has(D),P=M?this.measureNodeLabel(z):{width:0,height:0,textHeight:0},E=P.textHeight,I=P.width,F=P.height,B=0,V=0;if(M&&z.labelAttachment&&l){var H=l.getEntry(D,z.labelAttachment);if(H){var N=z.labelAttachmentPlacement||"below";if(N==="below"||N==="above"){var q=H.height/u;F+=q+gt,I=Math.max(I,H.width/u),V=N==="below"?(q+gt)/2:-(q+gt)/2}else{var X=H.width/u;I+=X+gt,F=Math.max(F,H.height/u),B=N==="right"?(X+gt)/2:-(X+gt)/2}}}var se=z.backdropColor?bt(z.backdropColor):[255,255,255,255],le=z.backdropShadowColor?bt(z.backdropShadowColor):[0,0,0,128],Ae=se.map(function(fe){return fe/255}),ve=le.map(function(fe){return fe/255}),re=(y=z.backdropShadowBlur)!==null&&y!==void 0?y:12,Z=(p=z.backdropPadding)!==null&&p!==void 0?p:6,te=z.backdropBorderColor?bt(z.backdropBorderColor):[0,0,0,0],ue=te.map(function(fe){return fe/255}),J=(x=z.backdropBorderWidth)!==null&&x!==void 0?x:0,j=(T=z.backdropCornerRadius)!==null&&T!==void 0?T:0,W=(w=z.backdropLabelPadding)!==null&&w!==void 0?w:-1,ge=W<0?Z:W,Te=(A=Ph[(C=z.backdropArea)!==null&&C!==void 0?C:"both"])!==null&&A!==void 0?A:0,_e={key:D,nodeIndex:S,label:z.label,labelWidth:I,labelHeight:F,textHeight:E,type:"default",position:z.labelPosition||st.labelPosition,labelAngle:(R=z.labelAngle)!==null&&R!==void 0?R:0,backdropColor:Ae,backdropShadowColor:ve,backdropShadowBlur:re,backdropPadding:Z,backdropBorderColor:ue,backdropBorderWidth:J,backdropCornerRadius:j,backdropLabelPadding:ge,backdropArea:Te,labelBoxOffset:[B,V]};i.processBackdrop(b,_e)}i.invalidateBuffers(),i.render(t)}}},{key:"renderLabelBackgrounds",value:function(t,e){var a=this.internals,i=a.labelBackgroundProgram,s=a.nodeDataCache,o=a.nodeDataTexture,l=Me.nodeLabel.writesPickingThisFrame(this.internals),u=[],d=$(this.displayedNodeLabels),c;try{for(d.s();!(c=d.n()).done;){var h=c.value,g=s[h];!g||g.visibility==="hidden"||e&&g.labelDepth!==e||!l&&!g.labelBackgroundColor||u.push(h)}}catch(S){d.e(S)}finally{d.f()}if(u.length!==0){i.reallocate(u.length);for(var v=0;v<u.length;v++){var _,m,f,b,y=u[v],p=s[y],x=(_=o?.getIndex(y))!==null&&_!==void 0?_:-1;if(!(x<0)){var T=this.measureNodeLabel(p),w=T.width,A=T.height,C=T.textHeight,R=mt(this.internals.pickingState,"nodeLabel",y)||mt(this.internals.pickingState,"node",y),G=p.labelBackgroundColor?Je(p.labelBackgroundColor):Je("transparent"),D={nodeIndex:x,id:Pn(R),color:G,labelWidth:w,labelHeight:A,textHeight:C,positionMode:(m=Jt[p.labelPosition||st.labelPosition])!==null&&m!==void 0?m:0,labelAngle:(f=p.labelAngle)!==null&&f!==void 0?f:0,padding:(b=p.labelBackgroundPadding)!==null&&b!==void 0?b:ti};i.processLabelBackground(v,D)}}i.invalidateBuffers(),i.render(t)}}},{key:"cacheAttachments",value:function(t){var e=this.internals,a=e.attachmentManager,i=e.pixelRatio,s=e.nodeDataCache,o=e.nodesWithBackdrop,l=e.graph;if(a){var u=$(o),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;if(this.displayedNodeLabels.has(c)){var h=s[c];if(!(!h||h.visibility==="hidden")&&!(t&&h.depth!==t)&&h.labelAttachment){var g=l.getNodeAttributes(c),v=this.measureNodeLabel(h),_=v.width,m=v.height,f={node:c,attributes:g,pixelRatio:i,labelWidth:_,labelHeight:m};a.renderAttachment(c,h.labelAttachment,f)}}}}catch(b){u.e(b)}finally{u.f()}a.regenerateAtlas()}}},{key:"renderAttachments",value:function(t,e){var a=this.internals,i=a.attachmentManager,s=a.attachmentProgram,o=a.nodeDataCache,l=a.nodesWithBackdrop,u=a.pixelRatio,d=a.nodeDataTexture;if(!(!i||!s)){var c=0;s.reallocateAttachments(l.size);var h=$(l),g;try{for(h.s();!(g=h.n()).done;){var v,_,m,f,b=g.value;if(this.displayedNodeLabels.has(b)){var y=o[b];if(!(!y||y.visibility==="hidden")&&!(e&&y.labelDepth!==e)&&y.labelAttachment){var p=i.getEntry(b,y.labelAttachment);if(p){var x=(v=d?.getIndex(b))!==null&&v!==void 0?v:-1;if(!(x<0)){var T=this.measureNodeLabel(y),w=T.width,A=T.height,C=T.textHeight,R=(_=dd[y.labelAttachmentPlacement||"below"])!==null&&_!==void 0?_:0;s.processAttachment(c,{nodeIndex:x,atlasX:p.x,atlasY:p.y,atlasW:p.width,atlasH:p.height,attachWidth:p.width/u,attachHeight:p.height/u,positionMode:(m=Jt[y.labelPosition||st.labelPosition])!==null&&m!==void 0?m:0,attachmentPlacement:R,labelWidth:w,labelHeight:A,textHeight:C,labelAngle:(f=y.labelAngle)!==null&&f!==void 0?f:0}),c++}}}}}}catch(G){h.e(G)}finally{h.f()}c!==0&&(s.reallocateAttachments(c),i.bindTexture(ia),s.invalidateBuffers(),s.render(t))}}},{key:"computeDisplayedEdgeLabels",value:function(){var t=this.internals,e=t.graph,a=t.stateManager,i=t.settings,s=t.edgesWithForcedLabels,o=a.getHighlightedNodes(),l=i.edgeLabelAnchors==="allNodes"?new Set(this.edgeAnchorGrid.getLabelsToDisplay(this.internals.getCameraState().ratio,i.labelDensity)):this.displayedNodeLabels,u=a.hovered,d=Lh({graph:e,hoveredNode:u?.kind==="node"?u.key:null,displayedNodeLabels:l,highlightedNodes:o});Ka(d,s),this.edgeLabelCandidates=d,this.displayedEdgeLabels=new Set}},{key:"filterEdgeLabelsForDepth",value:function(t){for(var e=this.internals,a=e.graph,i=e.nodeDataCache,s=e.edgeDataCache,o=[],l=new Set,u=0,d=this.edgeLabelCandidates.length;u<d;u++){var c=this.edgeLabelCandidates[u];if(!l.has(c)){l.add(c);var h=a.extremities(c),g=i[h[0]],v=i[h[1]],_=s[c];!_||!g||!v||_.visibility==="hidden"||_.labelVisibility==="hidden"||g.visibility==="hidden"||v.visibility==="hidden"||t&&_.labelDepth!==t||_.label&&o.push(c)}}return o}},{key:"renderEdgeLabels",value:function(t,e){var a=this.internals,i=a.graph,s=a.nodeDataCache,o=a.edgeDataCache,l=a.primitives,u=a.edgeLabelProgram,d=a.nodeDataTexture,c=a.edgeDataTexture;if(u){var h=this.filterEdgeLabelsForDepth(e),g=$(h),v;try{for(g.s();!(v=g.n()).done;){var _=v.value;this.displayedEdgeLabels.add(_)}}catch(X){g.e(X)}finally{g.f()}if(h.length!==0){if(this.labelsDirty){var m,f,b=0,y=$(h),p;try{for(y.s();!(p=y.n()).done;){var x=p.value;b+=o[x].label.length}}catch(X){y.e(X)}finally{y.f()}u.reallocate(b);var T=(m=l==null||(f=l.edges)===null||f===void 0||(f=f.label)===null||f===void 0?void 0:f.margin)!==null&&m!==void 0?m:5,w="over",A=0,C=$(h),R;try{for(C.s();!(R=C.n()).done;){var G,D,S=R.value,z=i.extremities(S),M=z[0],P=z[1],E=s[M],I=s[P],F=o[S],B=d.getIndex(M),V=d.getIndex(P),H=c.getIndex(S),N={text:F.label,x:(E.x+I.x)/2,y:(E.y+I.y)/2,size:Ri,color:F.labelColor,nodeSize:0,nodeIndex:-1,margin:T,position:(G=F.labelPosition)!==null&&G!==void 0?G:w,hidden:!1,forceLabel:pt(F),type:"default",zIndex:(D=F.zIndex)!==null&&D!==void 0?D:0,parentType:"edge",parentKey:S,fontKey:"",labelAngle:0,sourceX:E.x,sourceY:E.y,targetX:I.x,targetY:I.y,sourceSize:E.size,targetSize:I.size,sourceShape:E.shape||"circle",targetShape:I.shape||"circle",edgeSize:F.size,offset:0,edgeAttributes:F,sourceNodeIndex:B,targetNodeIndex:V,edgeIndex:H},q=u.processEdgeLabel(S,A,N);A+=q}}catch(X){C.e(X)}finally{C.f()}u.invalidateBuffers()}u.render(t)}}}},{key:"renderEdgeLabelBackgrounds",value:function(t,e){var a,i,s=this.internals,o=s.edgeLabelBackgroundProgram,l=s.edgeLabelProgram,u=s.edgeDataCache,d=s.primitives,c=s.edgeDataTexture;if(!(!c||!l||!o)){var h=Me.edgeLabel.writesPickingThisFrame(this.internals),g=(a=d==null||(i=d.edges)===null||i===void 0||(i=i.label)===null||i===void 0?void 0:i.margin)!==null&&a!==void 0?a:5,v="over",_=this.filterEdgeLabelsForDepth(e),m=[],f=$(_),b;try{for(f.s();!(b=f.n()).done;){var y=b.value;!h&&!u[y].labelBackgroundColor||m.push(y)}}catch(E){f.e(E)}finally{f.f()}if(m.length!==0){o.reallocate(m.length);for(var p=0;p<m.length;p++){var x,T,w,A=m[p],C=u[A],R=C.label,G=l.measureLabelAtlasWidth(R),D=(x=C.labelPosition)!==null&&x!==void 0?x:v,S=typeof D=="string"&&(T=Ih[D])!==null&&T!==void 0?T:0,z=mt(this.internals.pickingState,"edgeLabel",A)||mt(this.internals.pickingState,"edge",A),M=C.labelBackgroundColor?Je(C.labelBackgroundColor):Je("transparent"),P={edgeIndex:c.getIndex(A),baseFontSize:Ri,totalTextWidth:G,positionMode:S,margin:g,padding:(w=C.labelBackgroundPadding)!==null&&w!==void 0?w:Fh,color:M,id:Pn(z),edgeAttributes:C};o.processEdgeLabelBackground(p,A,P)}o.invalidateBuffers(),o.render(t)}}}}])})(),Gh=(function(){function r(n,t,e,a){ye(this,r),L(this,"nodeStates",new Map),L(this,"edgeStates",new Map),L(this,"hovered",null),L(this,"dirtyNodes",new Set),L(this,"dirtyEdges",new Set),L(this,"graphStateChanged",!1),L(this,"graphStateFlagsDirty",!1),this.scheduleRefresh=n,this.customNodeStateDefaults=t,this.customEdgeStateDefaults=e,this.customGraphStateDefaults=a,this.graphState=Ua(a)}return xe(r,[{key:"getNodeState",value:function(t){t=""+t;var e=this.nodeStates.get(t);return e||(e=Au(this.customNodeStateDefaults),this.nodeStates.set(t,e)),e}},{key:"getEdgeState",value:function(t){t=""+t;var e=this.edgeStates.get(t);return e||(e=Ru(this.customEdgeStateDefaults),this.edgeStates.set(t,e)),e}},{key:"getGraphState",value:function(){return this.flushGraphStateFlags(),this.graphState}},{key:"getHighlightedNodes",value:function(){var t=new Set,e=$(this.nodeStates),a;try{for(e.s();!(a=e.n()).done;){var i=De(a.value,2),s=i[0],o=i[1];o.isHighlighted&&t.add(s)}}catch(l){e.e(l)}finally{e.f()}return t}},{key:"setNodeState",value:function(t,e){t=""+t;var a=this.getNodeState(t);if(qt(a,e)){var i=K(K({},a),e);this.nodeStates.set(t,i),this.dirtyNodes.add(t),this.updateHoveredNodeTracking(t,a,i),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}}},{key:"setEdgeState",value:function(t,e){t=""+t;var a=this.getEdgeState(t);if(qt(a,e)){var i=K(K({},a),e);this.edgeStates.set(t,i),this.dirtyEdges.add(t),this.updateHoveredEdgeTracking(t,a,i),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}}},{key:"setGraphState",value:function(t){if(qt(this.graphState,t)){var e=K(K({},this.graphState),t);e.isIdle=!e.isPanning&&!e.isZooming&&!e.isDragging,this.graphState=e,this.graphStateChanged=!0,this.scheduleRefresh()}}},{key:"setNodesState",value:function(t,e){var a=!1,i=$(t),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;o=""+o;var l=this.getNodeState(o);if(qt(l,e)){var u=K(K({},l),e);this.nodeStates.set(o,u),this.dirtyNodes.add(o),this.updateHoveredNodeTracking(o,l,u),a=!0}}}catch(d){i.e(d)}finally{i.f()}a&&(this.graphStateFlagsDirty=!0,this.scheduleRefresh())}},{key:"setEdgesState",value:function(t,e){var a=!1,i=$(t),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;o=""+o;var l=this.getEdgeState(o);if(qt(l,e)){var u=K(K({},l),e);this.edgeStates.set(o,u),this.dirtyEdges.add(o),this.updateHoveredEdgeTracking(o,l,u),a=!0}}}catch(d){i.e(d)}finally{i.f()}a&&(this.graphStateFlagsDirty=!0,this.scheduleRefresh())}},{key:"markNodesDirty",value:function(t){var e=$(t),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;this.dirtyNodes.add(i)}}catch(s){e.e(s)}finally{e.f()}this.scheduleRefresh()}},{key:"removeNode",value:function(t){this.nodeStates.delete(t),this.dirtyNodes.delete(t),this.clearHoveredFor("node",t),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"removeEdge",value:function(t){this.edgeStates.delete(t),this.dirtyEdges.delete(t),this.clearHoveredFor("edge",t),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"pruneNodes",value:function(t){var e=$(this.nodeStates.keys()),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;t(i)||this.removeNode(i)}}catch(s){e.e(s)}finally{e.f()}}},{key:"pruneEdges",value:function(t){var e=$(this.edgeStates.keys()),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;t(i)||this.removeEdge(i)}}catch(s){e.e(s)}finally{e.f()}}},{key:"clearNodes",value:function(){this.nodeStates.clear(),this.dirtyNodes.clear(),this.clearHoveredForKinds(Cn("node")),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"clearEdges",value:function(){this.edgeStates.clear(),this.dirtyEdges.clear(),this.clearHoveredForKinds(Cn("edge")),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"resetGraphState",value:function(){this.graphState=Ua(this.customGraphStateDefaults),this.graphStateChanged=!1,this.graphStateFlagsDirty=!1}},{key:"clearDirtyTracking",value:function(){this.dirtyNodes.clear(),this.dirtyEdges.clear(),this.graphStateChanged=!1}},{key:"setHovered",value:function(t){this.hovered=t}},{key:"clearHoveredFor",value:function(t,e){this.hovered&&this.hovered.key===e&&Cn(t).includes(this.hovered.kind)&&(this.hovered=null)}},{key:"clearHoveredForKinds",value:function(t){this.hovered&&t.includes(this.hovered.kind)&&(this.hovered=null)}},{key:"updateGraphStateFromNodes",value:function(){var t,e=!1,a=!1,i=!1,s=$(this.nodeStates),o;try{for(s.s();!(o=s.n()).done;){var l=De(o.value,2),u=l[1];if(u.isHovered&&(e=!0),u.isHighlighted&&(a=!0),u.isDragged&&(i=!0),e&&a&&i)break}}catch(c){s.e(c)}finally{s.f()}!e&&((t=this.hovered)===null||t===void 0?void 0:t.kind)==="edge"&&(e=!0);var d=!this.graphState.isPanning&&!this.graphState.isZooming&&!i;(this.graphState.hasHovered!==e||this.graphState.hasHighlighted!==a||this.graphState.isDragging!==i||this.graphState.isIdle!==d)&&(this.graphStateChanged=!0),this.graphState=K(K({},this.graphState),{},{hasHovered:e,hasHighlighted:a,isDragging:i,isIdle:d})}},{key:"updateGraphStateFromEdges",value:function(){var t,e=((t=this.hovered)===null||t===void 0?void 0:t.kind)==="node";if(!e){var a=$(this.edgeStates),i;try{for(a.s();!(i=a.n()).done;){var s=De(i.value,2),o=s[1];if(o.isHovered){e=!0;break}}}catch(l){a.e(l)}finally{a.f()}}this.graphState.hasHovered!==e&&(this.graphStateChanged=!0),this.graphState=K(K({},this.graphState),{},{hasHovered:e})}},{key:"flushGraphStateFlags",value:function(){this.graphStateFlagsDirty&&(this.updateGraphStateFromNodes(),this.updateGraphStateFromEdges(),this.graphStateFlagsDirty=!1)}},{key:"updateHoveredNodeTracking",value:function(t,e,a){var i;if(e.isHovered!==a.isHovered)if(a.isHovered){var s;if(((s=this.hovered)===null||s===void 0?void 0:s.kind)==="node"&&this.hovered.key!==t){var o=this.hovered.key,l=this.getNodeState(o);this.nodeStates.set(o,K(K({},l),{},{isHovered:!1})),this.dirtyNodes.add(o)}this.hovered={kind:"node",key:t}}else((i=this.hovered)===null||i===void 0?void 0:i.kind)==="node"&&this.hovered.key===t&&(this.hovered=null)}},{key:"updateHoveredEdgeTracking",value:function(t,e,a){var i;if(e.isHovered!==a.isHovered)if(a.isHovered){var s;if(((s=this.hovered)===null||s===void 0?void 0:s.kind)==="edge"&&this.hovered.key!==t){var o=this.hovered.key,l=this.getEdgeState(o);this.edgeStates.set(o,K(K({},l),{},{isHovered:!1})),this.dirtyEdges.add(o)}this.hovered={kind:"edge",key:t}}else((i=this.hovered)===null||i===void 0?void 0:i.kind)==="edge"&&this.hovered.key===t&&(this.hovered=null)}}])})(),Di=1,Ci=2,ki=3,Li=4,zh=(function(r){function n(t,e){var a,i,s,o,l,u=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};ye(this,n),l=Fe(this,n),L(l,"nodeReducer",null),L(l,"edgeReducer",null),L(l,"stageCanvas",null),L(l,"mouseLayer",null),L(l,"gestureHint",null),L(l,"extraElements",{}),L(l,"webGLContext",null),L(l,"pickingFrameBuffer",null),L(l,"pickingTexture",null),L(l,"pickingDepthBuffer",null),L(l,"activeListeners",{}),L(l,"nodeVariableEntries",[]),L(l,"edgeVariableEntries",[]),L(l,"edgePathsByName",new Map),L(l,"nodeProgramIndex",{}),L(l,"edgeProgramIndex",{}),L(l,"edgeTextureIndexCache",{}),L(l,"nodeGraphCoords",{}),L(l,"nodeExtent",{x:[0,1],y:[0,1]}),L(l,"matrix",qe()),L(l,"invMatrix",qe()),L(l,"correctionRatio",1),L(l,"frameId",0),L(l,"customBBox",null),L(l,"gpuTimerExt",void 0),L(l,"activeGpuTimerQuery",null),L(l,"pendingGpuTimerQueries",[]),L(l,"normalizationFunction",Ar({x:[0,1],y:[0,1]})),L(l,"graphToViewportRatio",1),L(l,"pickingState",ch()),L(l,"prevNodeVisibilities",{}),L(l,"width",0),L(l,"height",0),L(l,"autoRescaleFrozen",!1),L(l,"stylesDeclaration",null),L(l,"resolvedStageStyle",{}),L(l,"renderFrame",null),L(l,"contextLost",!1),L(l,"pendingProcess","full"),L(l,"needToRefreshState",!1),L(l,"checkEdgesEventsFrame",null),L(l,"edgeStyleAnalysis",{dependency:"static",xAttribute:null,yAttribute:null}),L(l,"depthLayers",oe(wr)),L(l,"customLayerPrograms",new Map),L(l,"nodeShapeSlug",null),L(l,"sdfAtlas",null),L(l,"depthRanges",{nodes:{},edges:{}}),L(l,"nodeBaseDepth",{}),L(l,"edgeBaseDepth",{});var d=u.primitives,c=u.styles,h=u.settings,g=h===void 0?{}:h,v=u.nodeReducer,_=u.edgeReducer,m=u.customNodeState,f=u.customEdgeState,b=u.customGraphState;l.stateManager=new Gh(function(){return l.scheduleStateRefresh()},m,f,b);var y=d??zu;l.stylesDeclaration=c?{nodes:(a=c.nodes)!==null&&a!==void 0?a:ur.nodes,edges:(i=c.edges)!==null&&i!==void 0?i:ur.edges,stage:c.stage}:ur,l.nodeReducer=v??null,l.edgeReducer=_??null;var p=Ha(l.stylesDeclaration.nodes);l.nodeReducer&&(p.dependency="graph-state"),l.edgeStyleAnalysis=Ha(l.stylesDeclaration.edges),l.edgeReducer&&(l.edgeStyleAnalysis.dependency="graph-state"),l.stylesDeclaration.stage&&(l.resolvedStageStyle=Ya(l.stylesDeclaration.stage,l.stateManager.graphState));var x=Hu(g);if(hr(x),x.enableNodeDrag){var T=p.xAttribute,w=p.yAttribute;if((!T||!w)&&!x.dragPositionToAttributes)throw new Error('Sigma: `enableNodeDrag` is true but position attribute names could not be inferred from styles. Either use attribute bindings for x/y in your node styles (e.g. `x: { attribute: "x" }`), or provide a `dragPositionToAttributes` setting.')}if(ju(t),!(e instanceof HTMLElement))throw new Error("Sigma: container should be an html element.");l.container=e,l.edgeGroups=new dh(t,function(I,F){for(var B=0;B<I.length;B++){var V=l.stateManager.getEdgeState(I[B]);V.parallelIndex=B,V.parallelCount=F}});var A=new uh(t,l.viewportToGraph.bind(l),l.setNodesState.bind(l),function(I,F){return l.emit(I,F)});if(l.depthLayers=(s=y.depthLayers)!==null&&s!==void 0?s:oe(wr),!(c!=null&&c.nodes)&&!Sr.every(function(I){return l.depthLayers.includes(I)}))throw new Error("Sigma: depthLayers must include ".concat(Sr.join(", ")," for the built-in node styles."));if(!(c!=null&&c.edges)&&!Er.every(function(I){return l.depthLayers.includes(I)}))throw new Error("Sigma: depthLayers must include ".concat(Er.join(", ")," for the built-in edge styles."));l.itemBuckets={nodes:new hi(l.depthLayers),edges:new hi(l.depthLayers)},l.initWebGLContext(),l.mouseLayer=on("div",{position:"absolute",touchAction:"none",userSelect:"none"},{class:"sigma-mouse"}),l.container.appendChild(l.mouseLayer),l.resolvedStageStyle.background&&(l.container.style.backgroundColor=l.resolvedStageStyle.background),l.resolvedStageStyle.cursor&&(l.container.style.cursor=l.resolvedStageStyle.cursor);var C=new Xc(l.webGLContext),R=new fi(l.webGLContext,{channels:1}),G=new Zc(l.webGLContext),D=new fi(l.webGLContext,{channels:4}),S=l.webGLContext,z=new kh({gl:S,getFrameBuffer:function(){return l.pickingFrameBuffer},getPixelRatio:function(){return l.internals.pixelRatio},getDownSizingRatio:function(){return l.internals.settings.pickingDownSizingRatio},isRenderPending:function(){return l.renderFrame!==null},onIndex:function(F,B){var V;return Zo(l.internals,(V=l.pickingState.lookup[F])!==null&&V!==void 0?V:null,B)}}),M=l.initPrograms(y,x),P=y==null||(o=y.nodes)===null||o===void 0?void 0:o.labelAttachments,E=null;return P&&Object.keys(P).length>0&&(E=new qc(S,P,function(){return l.scheduleRender()})),l.internals=K(K({nodeDataCache:{},edgeDataCache:{},nodesWithForcedLabels:new Set,nodesWithBackdrop:new Set,edgesWithForcedLabels:new Set,settings:x,primitives:y,pixelRatio:Rr(),graph:t,stateManager:l.stateManager,dragManager:A,hoverResolver:z,nodeStyleAnalysis:p,pickingState:l.pickingState},M),{},{attachmentManager:E,nodeDataTexture:C,nodeFrameTexture:R,edgeDataTexture:G,edgeFrameTexture:D,getDimensions:function(){return l.getDimensions()},getGraphDimensions:function(){return l.getGraphDimensions()},getStagePadding:function(){return l.getStagePadding()},getCameraState:function(){return l.camera.getState()},getHitAtPosition:function(F){return l.getHitAtPosition(F)},setNodeState:function(F,B){return l.setNodeState(F,B)},setEdgeState:function(F,B){return l.setEdgeState(F,B)},updateContainerCursor:function(){return l.updateContainerCursor()},scheduleRefresh:function(){return l.scheduleRefresh()},viewportToFramedGraph:function(F){return l.viewportToFramedGraph(F)},viewportToGraph:function(F){return l.viewportToGraph(F)},framedGraphToViewport:function(F){return l.framedGraphToViewport(F)},scaleSize:function(F){return l.scaleSize(F)},emit:function(F,B){return l.emit(F,B)}}),l.labelRenderer=new Nh(l.internals),l.resize(),l.initializeWebGLLabels(),l.camera=new pi,l.bindCameraHandlers(),l.mouseCaptor=new ih(l.mouseLayer,l),l.mouseCaptor.setSettings(l.internals.settings),l.touchCaptor=new lh(l.mouseLayer,l),l.touchCaptor.setSettings(l.internals.settings),l.bindEventHandlers(),l.bindGraphHandlers(),l.handleSettingsUpdate(),l.refresh(),l}return Ne(n,r),xe(n,[{key:"initializeWebGLLabels",value:function(){this.sdfAtlas=new Pt,this.sdfAtlas.registerFont({family:"sans-serif",weight:"normal",style:"normal"})}},{key:"resetWebGLTexture",value:function(){var e=this.webGLContext;if(!this.pickingFrameBuffer)return this;var a=Math.ceil(this.width*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio),i=Math.ceil(this.height*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio);e.bindFramebuffer(e.FRAMEBUFFER,this.pickingFrameBuffer),this.pickingTexture&&e.deleteTexture(this.pickingTexture);var s=e.createTexture();s&&(e.bindTexture(e.TEXTURE_2D,s),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,a,i,0,e.RGBA,e.UNSIGNED_BYTE,null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,s,0),this.pickingTexture=s),this.pickingDepthBuffer&&e.deleteRenderbuffer(this.pickingDepthBuffer);var o=e.createRenderbuffer();return o&&(e.bindRenderbuffer(e.RENDERBUFFER,o),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,a,i),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,o),this.pickingDepthBuffer=o),e.bindFramebuffer(e.FRAMEBUFFER,null),this}},{key:"bindCameraHandlers",value:function(){var e=this;return this.activeListeners.camera=function(){e.refreshMatrices(),e.labelRenderer.labelsDirty=!0,e.scheduleRender()},this.activeListeners.cameraAnimationStart=function(a){var i=a.from,s=a.to;i.ratio!==s.ratio&&e.stateManager.setGraphState({isZooming:!0})},this.activeListeners.cameraAnimationEnd=function(){e.stateManager.setGraphState({isZooming:!1})},this.camera.on("updated",this.activeListeners.camera),this.camera.on("animationStart",this.activeListeners.cameraAnimationStart),this.camera.on("animationEnd",this.activeListeners.cameraAnimationEnd),this}},{key:"unbindCameraHandlers",value:function(){return this.camera.removeListener("updated",this.activeListeners.camera),this.camera.removeListener("animationStart",this.activeListeners.cameraAnimationStart),this.camera.removeListener("animationEnd",this.activeListeners.cameraAnimationEnd),this}},{key:"getHitAtPosition",value:function(e){var a;if(this.contextLost)return null;var i=this.webGLContext;i.bindFramebuffer(i.FRAMEBUFFER,this.pickingFrameBuffer);var s=tu(i,this.pickingFrameBuffer,e.x,e.y,this.internals.pixelRatio,this.internals.settings.pickingDownSizingRatio),o=co.apply(void 0,oe(s));return(a=this.pickingState.lookup[o])!==null&&a!==void 0?a:null}},{key:"bindEventHandlers",value:function(){return bh(this.internals,this.mouseCaptor,this.touchCaptor,this.activeListeners),this}},{key:"bindGraphHandlers",value:function(){var e=this;return yh({graph:this.internals.graph,edgeGroups:this.edgeGroups,updateNode:this.updateNode.bind(this),removeNode:this.removeNode.bind(this),addEdge:this.addEdge.bind(this),updateEdge:this.updateEdge.bind(this),removeEdge:this.removeEdge.bind(this),clearEdgeState:this.clearEdgeState.bind(this),clearNodeState:this.clearNodeState.bind(this),clearEdgeIndices:this.clearEdgeIndices.bind(this),clearNodeIndices:this.clearNodeIndices.bind(this),refresh:this.refresh.bind(this),scheduleProcess:function(){e.pendingProcess="full",e.scheduleRender()},markNodesDirty:function(i){e.internals.nodeStyleAnalysis.dependency==="graph-state"&&e.stateManager.markNodesDirty(i)}},this.activeListeners),this}},{key:"unbindGraphHandlers",value:function(){xh(this.internals.graph,this.activeListeners)}},{key:"getNodeShapeId",value:function(e){return this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&e.shape&&e.shape in this.internals.nodeShapeMap?this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[e.shape]]:Rn(e.shape||"circle")}},{key:"processNodes",value:function(){var e=this,a=this.internals.graph,i=this.internals.settings,s=this.getDimensions(),o=i.autoRescale,l=i.autoRescaleContent,u=this.nodeExtent;if(o===!1){var d=s.width,c=s.height;u={x:[-d/2,d/2],y:[-c/2,c/2]}}else(o!=="once"||!this.autoRescaleFrozen)&&(u=this.computeNodeExtent(),l!=="positions"&&!this.customBBox&&(u=Eh({extent:u,coords:this.nodeGraphCoords,nodeData:this.internals.nodeDataCache,dimensions:s,stagePadding:this.getStagePadding(),zoomToSizeRatioFunction:i.zoomToSizeRatioFunction,itemSizesReference:i.itemSizesReference,fitLabels:l==="labels",nodeLabelBox:function(V,H){return e.labelRenderer.nodeLabelBox(V,H)}})),o==="once"&&(this.autoRescaleFrozen=!0));this.nodeExtent=u,this.normalizationFunction=Ar(this.customBBox||this.nodeExtent);var h=new pi,g=vt(h.getState(),s,this.getGraphDimensions(),this.getStagePadding());this.labelRenderer.labelGrid.resizeAndClear(s,i.labelGridCellSize),this.labelRenderer.edgeAnchorGrid.resizeAndClear(s,i.labelGridCellSize);var v=i.renderEdgeLabels&&i.edgeLabelAnchors==="allNodes",_=!1;Tn(this.pickingState,"node");for(var m=a.nodes(),f=0,b=m.length;f<b;f++){var y=m[f],p=this.internals.nodeDataCache[y],x=this.nodeGraphCoords[y];p.x=x.x,p.y=x.y,this.normalizationFunction.applyTo(p),p.visibility!==this.prevNodeVisibilities[y]&&(_=!0),typeof p.label=="string"&&p.visibility!=="hidden"&&p.labelVisibility!=="hidden"&&this.labelRenderer.labelGrid.add(y,p.size,this.framedGraphToViewport(p,{matrix:g})),v&&p.visibility!=="hidden"&&this.labelRenderer.edgeAnchorGrid.add(y,p.size,this.framedGraphToViewport(p,{matrix:g}))}this.labelRenderer.labelGrid.organize(),this.labelRenderer.edgeAnchorGrid.organize(),this.nodeProgram.reallocate(m.length);var T=0;this.depthRanges.nodes={},this.nodeBaseDepth={};var w=this.internals.nodeDataCache,A=$(this.depthLayers),C;try{for(A.s();!(C=A.n()).done;){var R=C.value,G=this.itemBuckets.nodes.getSorted(R,function(B){return w[B].zIndex});if(G.length!==0){this.depthRanges.nodes[R]=[{offset:T,count:G.length}];var D=$(G),S;try{for(D.s();!(S=D.n()).done;){var z=S.value;this.nodeBaseDepth[z]=R,_i(this.pickingState,"node",z),this.addNodeToProgram(z,T++)}}catch(B){D.e(B)}finally{D.f()}}}}catch(B){A.e(B)}finally{A.f()}this.nodeProgram.invalidateBuffers();for(var M=0,P=m.length;M<P;M++)this.prevNodeVisibilities[m[M]]=this.internals.nodeDataCache[m[M]].visibility;this.labelRenderer.processWebGLLabels(m);var E=$(this.customLayerPrograms.values()),I;try{for(E.s();!(I=E.n()).done;){var F=I.value.program;F.cacheData&&F.cacheData()}}catch(B){E.e(B)}finally{E.f()}return _}},{key:"processEdges",value:function(){var e=this.internals.graph,a=e.edges();this.edgeProgram.reallocate(a.length);var i=0;Tn(this.pickingState,"edge"),this.depthRanges.edges={},this.edgeBaseDepth={};var s=this.internals.edgeDataCache,o=$(this.depthLayers),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=this.itemBuckets.edges.getSorted(u,function(v){return s[v].zIndex});if(d.length!==0){this.depthRanges.edges[u]=[{offset:i,count:d.length}];var c=$(d),h;try{for(c.s();!(h=c.n()).done;){var g=h.value;this.edgeBaseDepth[g]=u,_i(this.pickingState,"edge",g),this.addEdgeToProgram(g,i++)}}catch(v){c.e(v)}finally{c.f()}}}}catch(v){o.e(v)}finally{o.f()}this.edgeProgram.invalidateBuffers()}},{key:"updateNodeDepthRanges",value:function(e,a,i){var s=this.nodeProgramIndex[e];s!==void 0&&(Qa(this.depthRanges.nodes,a,s),Ja(this.depthRanges.nodes,i,s))}},{key:"updateEdgeDepthRanges",value:function(e,a,i){var s=this.edgeProgramIndex[e];s!==void 0&&(Qa(this.depthRanges.edges,a,s),Ja(this.depthRanges.edges,i,s))}},{key:"handleSettingsUpdate",value:function(){var e=this,a=this.internals.settings;return this.camera.minRatio=a.minCameraRatio,this.camera.maxRatio=a.maxCameraRatio,this.camera.enabledZooming=a.enableCameraZooming,this.camera.enabledPanning=a.enableCameraPanning,this.camera.enabledRotation=a.enableCameraRotation,a.cameraPanBoundaries?this.camera.constrainState=function(i){return e.cleanCameraState(i,a.cameraPanBoundaries&&Ee(a.cameraPanBoundaries)==="object"?a.cameraPanBoundaries:{})}:this.camera.constrainState=null,this.camera.setState(this.camera.getState()),this.mouseLayer.style.touchAction=a.gestureTarget==="graph"?"none":a.gestureTarget==="shared"?"pan-x pan-y":"auto",a.gestureTarget!=="shared"&&this.gestureHint&&(this.gestureHint.kill(),this.gestureHint=null),this.mouseCaptor.setSettings(this.internals.settings),this.touchCaptor.setSettings(this.internals.settings),this}},{key:"cleanCameraState",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=a.tolerance,s=i===void 0?0:i,o=a.boundaries,l=K({},e),u=o||this.nodeExtent,d=De(u.x,2),c=d[0],h=d[1],g=De(u.y,2),v=g[0],_=g[1],m=[this.graphToViewport({x:c,y:v},{cameraState:e}),this.graphToViewport({x:h,y:v},{cameraState:e}),this.graphToViewport({x:c,y:_},{cameraState:e}),this.graphToViewport({x:h,y:_},{cameraState:e})],f=1/0,b=-1/0,y=1/0,p=-1/0;m.forEach(function(z){var M=z.x,P=z.y;f=Math.min(f,M),b=Math.max(b,M),y=Math.min(y,P),p=Math.max(p,P)});var x=b-f,T=p-y,w=this.getDimensions(),A=w.width,C=w.height,R=0,G=0;if(x>=A?b<A-s?R=b-(A-s):f>s&&(R=f-s):b>A+s?R=b-(A+s):f<-s&&(R=f+s),T>=C?p<C-s?G=p-(C-s):y>s&&(G=y-s):p>C+s?G=p-(C+s):y<-s&&(G=y+s),R||G){var D=this.viewportToFramedGraph({x:0,y:0},{cameraState:e}),S=this.viewportToFramedGraph({x:R,y:G},{cameraState:e});R=S.x-D.x,G=S.y-D.y,l.x+=R,l.y+=G}return l}},{key:"refreshMatrices",value:function(){var e=this.camera.getState(),a=this.getDimensions(),i=this.getGraphDimensions(),s=this.getStagePadding();this.matrix=vt(e,a,i,s),this.invMatrix=vt(e,a,i,s,!0),this.correctionRatio=Kl(this.matrix,e,a),this.graphToViewportRatio=this.getGraphToViewportRatio()}},{key:"processData",value:function(){var e;this.emit("beforeProcess"),(e=this.internals.attachmentManager)===null||e===void 0||e.clear();var a=K({},this.pickingState.idsByKind),i=this.processNodes();(this.pendingProcess==="full"||i)&&this.processEdges(),hh(this.pickingState,this.internals),fh(a,this.pickingState.idsByKind)||this.internals.hoverResolver.invalidate(),this.pendingProcess="none",this.emit("afterProcess")}},{key:"render",value:function(){var e=this;if(this.contextLost)return this;this.emit("beforeRender");var a=function(){return e.internals.hoverResolver.frameRendered(),e.emit("afterRender"),e};if(this.renderFrame&&(cancelAnimationFrame(this.renderFrame),this.renderFrame=null),this.resize(),(this.pendingProcess!=="none"||this.needToRefreshState)&&(this.labelRenderer.labelsDirty=!0),this.pendingProcess!=="none"&&this.processData(),this.needToRefreshState&&this.refreshState(),this.needToRefreshState=!1,this.stateManager.clearDirtyTracking(),this.pendingProcess!=="none"&&this.processData(),this.clear(),this.resetWebGLTexture(),!this.internals.graph.order)return a();var i=this.mouseCaptor,s=this.camera.isAnimating()||i.isMoving||i.draggedEvents||i.currentWheelDirection;if(this.refreshMatrices(),this.frameId++,this.internals.settings.renderEdgeLabels&&!this.internals.edgeLabelProgram){var o=this.createEdgeLabelPrograms(),l=o.labelProgram,u=o.labelBackgroundProgram;this.internals.edgeLabelProgram=l,this.internals.edgeLabelBackgroundProgram=u}var d=this.internals.settings.DEBUG_logRenderStats?this.getDebugPrograms():null;d&&d.forEach(function(X){return X.resetDebugStats()}),this.internals.settings.DEBUG_gpuTimerQueries&&this.beginGpuTimerQuery(),this.internals.nodeFrameTexture.ensureCapacity(this.internals.nodeDataTexture.getCapacity()),this.internals.edgeFrameTexture.ensureCapacity(this.internals.edgeDataTexture.getCapacity());var c=this.getRenderParams(),h=Me.edge.writesPickingThisFrame(this.internals)?c:K(K({},c),{},{pickingFrameBuffer:null});this.labelRenderer.resetFrame();var g=this.webGLContext,v=Math.ceil(this.width*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio),_=Math.ceil(this.height*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio);if(g.bindFramebuffer(g.FRAMEBUFFER,this.pickingFrameBuffer),g.viewport(0,0,v,_),g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT),g.bindFramebuffer(g.FRAMEBUFFER,null),g.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio),g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT),this.internals.nodeDataTexture.upload(),this.internals.edgeDataTexture.upload(),this.nodeProgram.uploadLayerTexture(),this.edgeProgram.uploadAttributeTexture(),this.emit("afterTexturesUpload"),this.internals.nodeDataTexture.bind(ki),this.internals.edgeDataTexture.bind(Li),this.edgeFramePass.run(c,this.internals.edgeFrameTexture,this.internals.edgeDataTexture.getHighWaterMark(),this.edgeProgram.getAttributeTexture(),this.nodeProgram.getAttributeTexture()),this.internals.edgeFrameTexture.bind(Di),this.internals.settings.renderLabels){this.labelRenderer.computeDisplayedNodeLabels();var m=this.labelRenderer.buildFramePassPoints(),f=m.data,b=m.count;this.nodeFramePass.run(f,b,this.internals.nodeFrameTexture,c,this.nodeProgram.getAttributeTexture()),this.internals.nodeFrameTexture.bind(Ci)}this.internals.settings.renderEdgeLabels&&this.labelRenderer.computeDisplayedEdgeLabels();var y=$(this.customLayerPrograms.values()),p;try{for(y.s();!(p=y.n()).done;){var x=p.value.program;x.preRender&&x.preRender(c)}}catch(X){y.e(X)}finally{y.f()}g.bindFramebuffer(g.FRAMEBUFFER,null),g.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio),g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);var T=!this.internals.settings.hideLabelsOnMove||!s,w=$(this.depthLayers),A;try{for(w.s();!(A=w.n()).done;){var C=A.value,R=$(this.customLayerPrograms.values()),G;try{for(R.s();!(G=R.n()).done;){var D=G.value;D.depth===C&&D.program.render(c)}}catch(X){R.e(X)}finally{R.f()}var S=this.depthRanges.edges[C];if(S&&(!this.internals.settings.hideEdgesOnMove||!s)){var z=$(S),M;try{for(z.s();!(M=z.n()).done;){var P=M.value,E=P.offset,I=P.count;I>0&&this.edgeProgram.render(h,E,I)}}catch(X){z.e(X)}finally{z.f()}}this.internals.settings.renderEdgeLabels&&T&&(this.labelRenderer.renderEdgeLabelBackgrounds(Me.edgeLabel.writesPickingThisFrame(this.internals)?c:K(K({},c),{},{pickingFrameBuffer:null}),C),this.labelRenderer.renderEdgeLabels(c,C)),this.labelRenderer.cacheAttachments(C),this.labelRenderer.renderBackdrops(K(K({},c),{},{pickingFrameBuffer:null}),C);var F=this.depthRanges.nodes[C];if(F){var B=$(F),V;try{for(B.s();!(V=B.n()).done;){var H=V.value,N=H.offset,q=H.count;q>0&&this.nodeProgram.render(c,N,q)}}catch(X){B.e(X)}finally{B.f()}}T&&(this.labelRenderer.renderAttachments(K(K({},c),{},{pickingFrameBuffer:null}),C),this.labelRenderer.renderLabelBackgrounds(Me.nodeLabel.writesPickingThisFrame(this.internals)?c:K(K({},c),{},{pickingFrameBuffer:null}),C),this.internals.settings.renderLabels&&this.labelRenderer.renderWebGLLabels(c,C))}}catch(X){w.e(X)}finally{w.f()}return this.labelRenderer.labelsDirty=!1,this.internals.settings.DEBUG_displayPickingLayer&&(g.bindFramebuffer(g.READ_FRAMEBUFFER,this.pickingFrameBuffer),g.bindFramebuffer(g.DRAW_FRAMEBUFFER,null),g.blitFramebuffer(0,0,v,_,0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio,g.COLOR_BUFFER_BIT,g.NEAREST)),this.internals.settings.DEBUG_gpuTimerQueries&&this.endGpuTimerQuery(),this.pollGpuTimerQueries(),d&&this.logRenderStats(d),a()}},{key:"getDebugPrograms",value:function(){return[this.nodeProgram,this.edgeProgram,this.internals.labelProgram,this.internals.edgeLabelProgram,this.internals.edgeLabelBackgroundProgram,this.internals.backdropProgram,this.internals.labelBackgroundProgram,this.internals.attachmentProgram].filter(function(e){return e!==null})}},{key:"logRenderStats",value:function(e){var a={},i=$(e),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;a[o.constructor.name]=K({},o.debugStats)}}catch(l){i.e(l)}finally{i.f()}console.log("[sigma] DEBUG_logRenderStats: frame #".concat(this.frameId)),console.table(a)}},{key:"getGpuTimerExtension",value:function(){return this.gpuTimerExt===void 0&&(this.gpuTimerExt=this.webGLContext.getExtension("EXT_disjoint_timer_query_webgl2"),this.gpuTimerExt||console.warn("Sigma: DEBUG_gpuTimerQueries is enabled, but this browser/driver doesn't support EXT_disjoint_timer_query_webgl2.")),this.gpuTimerExt}},{key:"beginGpuTimerQuery",value:function(){var e=this.getGpuTimerExtension();if(e){var a=this.webGLContext,i=a.createQuery();i&&(a.beginQuery(e.TIME_ELAPSED_EXT,i),this.activeGpuTimerQuery=i)}}},{key:"endGpuTimerQuery",value:function(){!this.gpuTimerExt||!this.activeGpuTimerQuery||(this.webGLContext.endQuery(this.gpuTimerExt.TIME_ELAPSED_EXT),this.pendingGpuTimerQueries.push({query:this.activeGpuTimerQuery,frameId:this.frameId}),this.activeGpuTimerQuery=null)}},{key:"pollGpuTimerQueries",value:function(){if(this.pendingGpuTimerQueries.length!==0){var e=this.webGLContext,a=this.gpuTimerExt;if(!a){this.pendingGpuTimerQueries.forEach(function(c){var h=c.query;return e.deleteQuery(h)}),this.pendingGpuTimerQueries=[];return}var i=e.getParameter(a.GPU_DISJOINT_EXT),s=[],o=$(this.pendingGpuTimerQueries),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;if(!e.getQueryParameter(u.query,e.QUERY_RESULT_AVAILABLE)){s.push(u);continue}if(!i){var d=e.getQueryParameter(u.query,e.QUERY_RESULT);console.log("[sigma] DEBUG_gpuTimerQueries: frame #".concat(u.frameId," GPU time = ").concat((d/1e6).toFixed(2),"ms"))}e.deleteQuery(u.query)}}catch(c){o.e(c)}finally{o.f()}this.pendingGpuTimerQueries=s}}},{key:"postEvaluateNode",value:function(e,a,i){var s=e;s.x===void 0&&(s.x=a.x),s.y===void 0&&(s.y=a.y),e.highlighted=i.isHighlighted;for(var o=0,l=this.nodeVariableEntries.length;o<l;o++){var u,d,c=De(this.nodeVariableEntries[o],2),h=c[0],g=c[1];s[h]=(u=(d=s[h])!==null&&d!==void 0?d:a[h])!==null&&u!==void 0?u:g.default}}},{key:"addNode",value:function(e){var a=this.internals.graph.getNodeAttributes(e),i=this.stateManager.getNodeState(e),s=this.internals.nodeDataCache[e]||{};if(qa(this.stylesDeclaration.nodes,a,i,this.stateManager.graphState,this.internals.graph,s),this.postEvaluateNode(s,a,i),this.nodeReducer){var o=this.nodeReducer(e,s,a,i,this.stateManager.graphState,this.internals.graph);s=K(K({},s),o)}if(typeof s.x!="number"||typeof s.y!="number")throw new Error('Sigma: could not find a valid position (x, y) for node "'.concat(e,'". ')+"Provide coordinates via node attributes, styles, or a nodeReducer.");this.internals.nodeShapeMap?(!s.shape||!(s.shape in this.internals.nodeShapeMap))&&(s.shape=Object.keys(this.internals.nodeShapeMap)[0]):this.nodeShapeSlug&&(s.shape=this.nodeShapeSlug),this.internals.nodeDataCache[e]=s,this.nodeGraphCoords[e]={x:s.x,y:s.y},St(this.internals.nodesWithForcedLabels,e,pt(s)),St(this.internals.nodesWithBackdrop,e,Za(s)),this.itemBuckets.nodes.set(e,s.depth)}},{key:"updateNode",value:function(e){this.addNode(e);var a=this.internals.nodeDataCache[e];this.normalizationFunction.applyTo(a)}},{key:"removeNode",value:function(e){Ti(this.pickingState,"node",e),this.itemBuckets.nodes.remove(e),delete this.internals.nodeDataCache[e],delete this.nodeGraphCoords[e],delete this.nodeProgramIndex[e],this.internals.nodeDataTexture.free(e),this.internals.dragManager.removeNode(e),this.stateManager.removeNode(e),this.internals.nodesWithForcedLabels.delete(e),this.internals.nodesWithBackdrop.delete(e)}},{key:"postEvaluateEdge",value:function(e,a){for(var i=e,s=0,o=this.edgeVariableEntries.length;s<o;s++){var l,u,d=De(this.edgeVariableEntries[s],2),c=d[0],h=d[1];i[c]=(l=(u=i[c])!==null&&u!==void 0?u:a[c])!==null&&l!==void 0?l:h.default}}},{key:"applyEdgeSpread",value:function(e,a,i){var s;if(!(i.parallelCount<=1)){var o=this.internals.graph.source(e),l=this.internals.graph.target(e),u=o===l,d=u?a.selfLoopPath||a.path:a.parallelPath||a.path,c=d?this.edgePathsByName.get(d):void 0;if(c!=null&&c.spread){var h=(s=a.parallelSpread)!==null&&s!==void 0?s:.25,g=c.spread.compute(i.parallelIndex,i.parallelCount,h);!u&&this.internals.graph.isDirected(e)&&o>l&&(g=-g),a[c.spread.variable]=g}}}},{key:"addEdge",value:function(e){var a=this.internals.graph.getEdgeAttributes(e),i=this.stateManager.getEdgeState(e),s={};if(Xa(this.stylesDeclaration.edges,a,i,this.stateManager.graphState,this.internals.graph,s),this.postEvaluateEdge(s,a),this.edgeReducer){var o=this.edgeReducer(e,s,a,i,this.stateManager.graphState,this.internals.graph);s=K(K({},s),o)}this.applyEdgeSpread(e,s,i),this.internals.edgeDataCache[e]=s,St(this.internals.edgesWithForcedLabels,e,pt(s)),this.itemBuckets.edges.set(e,s.depth)}},{key:"updateEdge",value:function(e){this.addEdge(e)}},{key:"removeEdge",value:function(e){this.itemBuckets.edges.remove(e),delete this.internals.edgeDataCache[e],delete this.edgeProgramIndex[e],delete this.edgeTextureIndexCache[e],this.internals.edgeDataTexture.free(e),Ti(this.pickingState,"edge",e),this.stateManager.removeEdge(e),this.internals.edgesWithForcedLabels.delete(e)}},{key:"clearNodeIndices",value:function(){var e;this.labelRenderer.resetLabelGrid(),this.autoRescaleFrozen||(this.nodeExtent={x:[0,1],y:[0,1]}),this.internals.nodeDataCache={},this.nodeGraphCoords={},this.nodeProgramIndex={},(e=this.internals.nodeDataTexture)===null||e===void 0||e.clear(),this.internals.nodesWithForcedLabels.clear(),this.internals.nodesWithBackdrop.clear(),this.prevNodeVisibilities={},this.itemBuckets.nodes.clearAll(),this.depthRanges.nodes={},this.nodeBaseDepth={}}},{key:"clearEdgeIndices",value:function(){var e;this.internals.edgeDataCache={},this.edgeProgramIndex={},this.edgeTextureIndexCache={},(e=this.internals.edgeDataTexture)===null||e===void 0||e.clear(),this.internals.edgesWithForcedLabels.clear(),this.itemBuckets.edges.clearAll(),this.depthRanges.edges={},this.edgeBaseDepth={},this.edgeGroups.clear()}},{key:"clearIndices",value:function(){this.clearEdgeIndices(),this.clearNodeIndices()}},{key:"clearNodeState",value:function(){this.labelRenderer.resetFrame(),this.internals.nodesWithBackdrop.clear(),this.internals.dragManager.clear(),this.autoRescaleFrozen=!1,this.stateManager.clearNodes(),Tn(this.pickingState,"node")}},{key:"clearEdgeState",value:function(){this.labelRenderer.clearEdgeLabels(),this.stateManager.clearEdges(),Tn(this.pickingState,"edge")}},{key:"clearState",value:function(){this.clearEdgeState(),this.clearNodeState(),this.stateManager.resetGraphState()}},{key:"addNodeToProgram",value:function(e,a){var i,s=this.internals.nodeDataCache[e];this.internals.nodeDataTexture.allocate(e),(i=this.internals.nodeDataTexture).updateNode.apply(i,[e,s.x,s.y,s.size,this.getNodeShapeId(s)].concat(oe(cr(s)),[s.color]));var o=this.internals.nodeDataTexture.getIndex(e);this.nodeProgram.process(mt(this.pickingState,"node",e),a,s,o),this.nodeProgramIndex[e]=a}},{key:"addEdgeToProgram",value:function(e,a){var i,s,o=this.internals.edgeDataCache[e],l=this.internals.graph.source(e),u=this.internals.graph.target(e),d=this.internals.edgeDataTexture.allocate(e);this.edgeTextureIndexCache[e]=d;var c=l===u,h=!c&&((i=(s=this.stateManager.getEdgeState(e))===null||s===void 0?void 0:s.parallelCount)!==null&&i!==void 0?i:1)>1,g=this.edgeProgram.resolveEdgeIds(o,c,h),v=g.pathId,_=g.headId,m=g.tailId,f=g.headLengthRatio,b=g.tailLengthRatio;this.internals.edgeDataTexture.updateEdge(e,this.internals.nodeDataTexture.getIndex(l),this.internals.nodeDataTexture.getIndex(u),o.size,f,b,v,_,m),this.edgeProgram.process(mt(this.pickingState,"edge",e),a,this.internals.nodeDataCache[l],this.internals.nodeDataCache[u],o,d),this.edgeProgramIndex[e]=a}},{key:"getRenderParams",value:function(){return{frameId:this.frameId,matrix:this.matrix,invMatrix:this.invMatrix,width:this.width,height:this.height,pixelRatio:this.internals.pixelRatio,zoomRatio:this.camera.ratio,cameraAngle:this.camera.angle,sizeRatio:1/this.scaleSize(),correctionRatio:this.correctionRatio,downSizingRatio:this.internals.settings.pickingDownSizingRatio,minEdgeThickness:this.internals.settings.minEdgeThickness,antiAliasingFeather:this.internals.settings.antiAliasingFeather,nodePickingPadding:this.internals.settings.nodePickingPadding,edgePickingPadding:this.internals.settings.edgePickingPadding,labelPickingPadding:this.internals.settings.labelPickingPadding,nodeDataTextureUnit:ki,nodeDataTextureWidth:this.internals.nodeDataTexture.getTextureWidth(),nodeFrameTextureUnit:Ci,nodeFrameTextureWidth:this.internals.nodeFrameTexture.getTextureWidth(),edgeDataTextureUnit:Li,edgeDataTextureWidth:this.internals.edgeDataTexture.getTextureWidth(),edgeFrameTextureUnit:Di,edgeFrameTextureWidth:this.internals.edgeFrameTexture.getTextureWidth(),pickingFrameBuffer:this.pickingFrameBuffer,labelPixelSnapping:this.internals.settings.labelPixelSnapping?1:0}}},{key:"getStagePadding",value:function(){var e=this.internals.settings,a=e.stagePadding,i=e.autoRescale;return i&&a||0}},{key:"getLayerElement",value:function(e){if(e==="mouse")return this.mouseLayer;var a=this.extraElements[e];if(!a)throw new Error('Sigma: layer "'.concat(e,'" does not exist'));return a}},{key:"initWebGLContext",value:function(){var e=this,a=this.createWebGLContext("stage");this.stageCanvas=this.extraElements.stage,this.webGLContext=a,this.stageCanvas.addEventListener("webglcontextlost",function(i){e.webGLContext&&(i.preventDefault(),e.contextLost=!0,e.renderFrame&&(cancelAnimationFrame(e.renderFrame),e.renderFrame=null),e.gpuTimerExt=void 0,e.activeGpuTimerQuery=null,e.pendingGpuTimerQueries=[],e.emit("webglContextLost"))}),this.stageCanvas.addEventListener("webglcontextrestored",function(){requestAnimationFrame(function(){e.webGLContext&&!e.webGLContext.isContextLost()&&e.restoreWebGLContext()})}),this.initPickingFramebuffer()}},{key:"initPickingFramebuffer",value:function(){var e=this.webGLContext,a=e.createFramebuffer();if(!a)throw new Error("Sigma: cannot create picking frame buffer");e.bindFramebuffer(e.FRAMEBUFFER,a);var i=e.createTexture();if(!i)throw new Error("Sigma: cannot create picking texture");e.bindTexture(e.TEXTURE_2D,i),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,i,0);var s=e.createRenderbuffer();if(!s)throw new Error("Sigma: cannot create picking depth buffer");if(e.bindRenderbuffer(e.RENDERBUFFER,s),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,1,1),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,s),e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE)throw new Error("Sigma: picking framebuffer is not complete");e.bindFramebuffer(e.FRAMEBUFFER,null),this.pickingFrameBuffer=a,this.pickingTexture=i,this.pickingDepthBuffer=s}},{key:"initPrograms",value:function(e,a){var i=this,s=this.webGLContext,o=zc(s,this.pickingFrameBuffer,i,e?.nodes,a.antialiasNodes),l=o.nodeProgram,u=o.labelProgram,d=o.backdropProgram,c=o.labelBackgroundProgram,h=o.attachmentProgram,g=o.framePass,v=o.shapeSlug,_=o.shapeNameToIndex,m=o.shapeGlobalIds,f=o.variables;this.nodeProgram=l,this.nodeFramePass=g,this.nodeVariableEntries=Object.entries(f),v&&(this.nodeShapeSlug=v);var b=Mc(s,this.pickingFrameBuffer,i,e?.edges,a.antialiasEdges,e?.nodes),y=b.edgeProgram,p=b.createLabelPrograms,x=b.framePass,T=b.variables,w=b.paths;return this.createEdgeLabelPrograms=p,this.edgeProgram=y,this.edgeFramePass=x,this.edgeVariableEntries=Object.entries(T),this.edgePathsByName=new Map(w.map(function(A){return[A.name,A]})),{labelProgram:u,edgeLabelProgram:null,edgeLabelBackgroundProgram:null,backdropProgram:d,labelBackgroundProgram:c,attachmentProgram:h,nodeShapeMap:_??null,nodeGlobalShapeIds:m??null}}},{key:"restoreWebGLContext",value:function(){var e,a,i,s,o,l=this.internals;this.initPickingFramebuffer(),(e=l.nodeDataTexture)===null||e===void 0||e.restore(),(a=l.nodeFrameTexture)===null||a===void 0||a.restore(),(i=l.edgeDataTexture)===null||i===void 0||i.restore(),(s=l.edgeFrameTexture)===null||s===void 0||s.restore(),(o=l.attachmentManager)===null||o===void 0||o.restore(),l.hoverResolver.reset(),Object.assign(l,this.initPrograms(l.primitives,l.settings));var u=$(this.customLayerPrograms.values()),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;c.program.kill(),c.program=c.factory(this.webGLContext)}}catch(h){u.e(h)}finally{u.f()}this.contextLost=!1,this.emit("webglContextRestored"),this.refresh()}},{key:"createLayer",value:function(e,a){var i=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};if(this.extraElements[e])throw new Error('Sigma: a layer named "'.concat(e,'" already exists'));var s=on(a,{position:"absolute"},{class:"sigma-".concat(e)});return i.style&&Object.assign(s.style,i.style),this.extraElements[e]=s,"beforeLayer"in i&&i.beforeLayer?this.getLayerElement(i.beforeLayer).before(s):"afterLayer"in i&&i.afterLayer?this.getLayerElement(i.afterLayer).after(s):this.container.appendChild(s),s}},{key:"createCanvas",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.createLayer(e,"canvas",a)}},{key:"createWebGLContext",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=this.createCanvas(e,a);a.hidden&&i.remove();var s=i.getContext("webgl2",K({preserveDrawingBuffer:!1,antialias:!1,depth:!0},a));if(!s)throw new Error("Sigma: WebGL 2 is not supported by your browser. Please use a modern browser (Chrome 56+, Firefox 51+, Safari 15+, Edge 79+).");return s.blendFunc(s.ONE,s.ONE_MINUS_SRC_ALPHA),s}},{key:"killLayer",value:function(e){if(e==="stage"||e==="mouse")throw new Error('Sigma: cannot kill built-in layer "'.concat(e,'"'));var a=this.extraElements[e];if(!a)throw new Error("Sigma: cannot kill layer ".concat(e,", which does not exist"));return a.remove(),delete this.extraElements[e],this}},{key:"getWebGLContext",value:function(){if(!this.webGLContext)throw new Error("Sigma: WebGL context is not available");return this.webGLContext}},{key:"getNodeDataTexture",value:function(){if(!this.internals.nodeDataTexture)throw new Error("Sigma: node data texture is not available");return this.internals.nodeDataTexture}},{key:"getNormalizationFunction",value:function(){return this.normalizationFunction}},{key:"addCustomLayerProgram",value:function(e,a,i){var s;if(!this.depthLayers.includes(a))throw new Error('Sigma: cannot add custom layer program at depth "'.concat(a,'", ')+"it must be declared in primitives.depthLayers. Current layers: ".concat(this.depthLayers.join(", ")));(s=this.customLayerPrograms.get(e))===null||s===void 0||s.program.kill();var o=i(this.webGLContext);return this.customLayerPrograms.set(e,{depth:a,factory:i,program:o}),o.cacheData&&o.cacheData(),this.scheduleRender(),this}},{key:"removeCustomLayerProgram",value:function(e){var a=this.customLayerPrograms.get(e);return a&&(a.program.kill(),this.customLayerPrograms.delete(e),this.scheduleRender()),this}},{key:"getCamera",value:function(){return this.camera}},{key:"setCamera",value:function(e){return this.camera.cancelAnimation(),this.unbindCameraHandlers(),this.camera=e,this.bindCameraHandlers(),this.scheduleRender(),this}},{key:"getContainer",value:function(){return this.container}},{key:"getGraph",value:function(){return this.internals.graph}},{key:"setGraph",value:function(e){return e===this.internals.graph?this:(this.stateManager.pruneNodes(function(a){return e.hasNode(a)}),this.stateManager.pruneEdges(function(a){return e.hasEdge(a)}),this.unbindGraphHandlers(),this.checkEdgesEventsFrame!==null&&(cancelAnimationFrame(this.checkEdgesEventsFrame),this.checkEdgesEventsFrame=null),this.internals.graph=e,this.autoRescaleFrozen=!1,this.bindGraphHandlers(),this.refresh(),this)}},{key:"getMouseCaptor",value:function(){return this.mouseCaptor}},{key:"getTouchCaptor",value:function(){return this.touchCaptor}},{key:"getDimensions",value:function(){return{width:this.width,height:this.height}}},{key:"getGraphDimensions",value:function(){var e=this.customBBox||this.nodeExtent;return{width:e.x[1]-e.x[0]||1,height:e.y[1]-e.y[0]||1}}},{key:"getNodeDisplayData",value:function(e){var a=this.internals.nodeDataCache[e];return a?Object.assign({},a):void 0}},{key:"getEdgeDisplayData",value:function(e){var a=this.internals.edgeDataCache[e];return a?Object.assign({},a):void 0}},{key:"getNodeState",value:function(e){return this.stateManager.getNodeState(e)}},{key:"getEdgeState",value:function(e){return this.stateManager.getEdgeState(e)}},{key:"getGraphState",value:function(){return this.stateManager.getGraphState()}},{key:"setNodeState",value:function(e,a){return this.stateManager.setNodeState(e,a),this}},{key:"setEdgeState",value:function(e,a){return this.stateManager.setEdgeState(e,a),this}},{key:"setGraphState",value:function(e){return this.stateManager.setGraphState(e),this}},{key:"_setPanning",value:function(e){this.stateManager.setGraphState({isPanning:e})}},{key:"_setZooming",value:function(e){this.stateManager.setGraphState({isZooming:e})}},{key:"_hasNodeDrag",value:function(){var e=this.internals.dragManager;return!!(e.pendingNode||e.session)}},{key:"_showGestureHint",value:function(e){var a=this.internals.settings;a.gestureTarget==="shared"&&(this.gestureHint=this.gestureHint||new Ch(this.container),this.gestureHint.show(e,a))}},{key:"setNodesState",value:function(e,a){return this.stateManager.setNodesState(e,a),this}},{key:"setEdgesState",value:function(e,a){return this.stateManager.setEdgesState(e,a),this}},{key:"updateContainerCursor",value:function(){var e=this.stateManager.hovered,a=this.resolvedStageStyle.cursor||"";this.container.style.cursor=e&&gh(this.internals,e)||a}},{key:"refreshStageStyle",value:function(){this.resolvedStageStyle=Ya(this.stylesDeclaration.stage,this.stateManager.graphState),this.resolvedStageStyle.background!==void 0&&(this.container.style.backgroundColor=this.resolvedStageStyle.background),this.updateContainerCursor()}},{key:"getNodeDisplayedLabels",value:function(){return new Set(this.labelRenderer.displayedNodeLabels)}},{key:"getEdgeDisplayedLabels",value:function(){return new Set(this.labelRenderer.displayedEdgeLabels)}},{key:"getSettings",value:function(){return K({},this.internals.settings)}},{key:"getSetting",value:function(e){return this.internals.settings[e]}},{key:"getStyles",value:function(){return K({},this.stylesDeclaration)}},{key:"getPrimitives",value:function(){return K({},this.internals.primitives)}},{key:"setSetting",value:function(e,a){return this.internals.settings[e]=a,hr(this.internals.settings),this.handleSettingsUpdate(),this.scheduleRefresh(),this}},{key:"updateSetting",value:function(e,a){return this.setSetting(e,a(this.internals.settings[e])),this}},{key:"setSettings",value:function(e){return this.internals.settings=K(K({},this.internals.settings),e),hr(this.internals.settings),this.handleSettingsUpdate(),this.scheduleRefresh(),this}},{key:"resize",value:function(e){var a=this.width,i=this.height;if(this.width=this.container.offsetWidth,this.height=this.container.offsetHeight,this.internals.pixelRatio=Rr(),this.width===0)if(this.internals.settings.allowInvalidContainer)this.width=1;else throw new Error("Sigma: Container has no width. You can set the allowInvalidContainer setting to true to stop seeing this error.");if(this.height===0)if(this.internals.settings.allowInvalidContainer)this.height=1;else throw new Error("Sigma: Container has no height. You can set the allowInvalidContainer setting to true to stop seeing this error.");if(!e&&a===this.width&&i===this.height)return this;this.labelRenderer.labelsDirty=!0;for(var s=0,o=[this.mouseLayer].concat(oe(Object.values(this.extraElements)));s<o.length;s++){var l=o[s];l.style.width=this.width+"px",l.style.height=this.height+"px"}return this.webGLContext&&(this.stageCanvas.setAttribute("width",this.width*this.internals.pixelRatio+"px"),this.stageCanvas.setAttribute("height",this.height*this.internals.pixelRatio+"px"),this.webGLContext.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio)),this.emit("resize"),this}},{key:"clear",value:function(){return this.emit("beforeClear"),this.webGLContext.bindFramebuffer(WebGLRenderingContext.FRAMEBUFFER,null),this.webGLContext.clear(WebGLRenderingContext.COLOR_BUFFER_BIT),this.emit("afterClear"),this}},{key:"scheduleStateRefresh",value:function(){this.needToRefreshState=!0,this.scheduleRender()}},{key:"refreshState",value:function(){var e=this,a;this.stateManager.flushGraphStateFlags();var i=this.stateManager.graphStateChanged&&this.internals.nodeStyleAnalysis.dependency==="graph-state",s=this.stateManager.graphStateChanged&&this.edgeStyleAnalysis.dependency==="graph-state",o=!1;if(i)this.internals.graph.forEachNode(function(v){e.refreshNodeState(v)&&(o=!0)});else if(this.internals.nodeStyleAnalysis.dependency!=="static"){var l=$(this.stateManager.dirtyNodes),u;try{for(l.s();!(u=l.n()).done;){var d=u.value;this.refreshNodeState(d)&&(o=!0)}}catch(v){l.e(v)}finally{l.f()}}if(s)this.internals.graph.forEachEdge(function(v){e.refreshEdgeState(v)&&(o=!0)});else if(this.edgeStyleAnalysis.dependency!=="static"){var c=$(this.stateManager.dirtyEdges),h;try{for(c.s();!(h=c.n()).done;){var g=h.value;this.refreshEdgeState(g)&&(o=!0)}}catch(v){c.e(v)}finally{c.f()}}this.stateManager.graphStateChanged&&(a=this.stylesDeclaration)!==null&&a!==void 0&&a.stage&&this.refreshStageStyle(),this.stateManager.clearDirtyTracking(),o&&(this.pendingProcess="full")}},{key:"refreshNodeState",value:function(e){var a=this.internals.nodeDataCache[e];if(!a||this.nodeReducer){var i,s,o,l,u=(i=this.internals.nodeDataCache[e])===null||i===void 0?void 0:i.depth,d=(s=this.internals.nodeDataCache[e])===null||s===void 0?void 0:s.zIndex,c=(o=this.internals.nodeDataCache[e])===null||o===void 0?void 0:o.labelAttachment;this.updateNode(e);var h=this.internals.nodeDataCache[e];this.internals.attachmentManager&&h.labelAttachment!==c&&this.internals.attachmentManager.invalidateNode(e);var g;this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&h.shape&&h.shape in this.internals.nodeShapeMap?g=this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[h.shape]]:g=Rn(h.shape||"circle"),(l=this.internals.nodeDataTexture).updateNode.apply(l,[e,h.x,h.y,h.size,g].concat(oe(cr(h)),[h.color])),u&&h.depth!==u&&this.updateNodeDepthRanges(e,u,h.depth);var v=this.nodeProgramIndex[e];return v!==void 0&&(this.addNodeToProgram(e,v),this.nodeProgram.invalidateBuffers()),d!==void 0&&h.zIndex!==d}var _=this.internals.graph.getNodeAttributes(e),m=this.stateManager.getNodeState(e),f=a.size,b=a.shape,y=a.depth,p=a.zIndex,x=a.labelAttachment,T=a.rotationAlignment,w=a.labelRotationAlignment,A=a.color;qa(this.stylesDeclaration.nodes,_,m,this.stateManager.graphState,this.internals.graph,a),this.postEvaluateNode(a,_,m);var C=this.nodeGraphCoords[e],R=a.x!==C.x||a.y!==C.y;if(R&&(C.x=a.x,C.y=a.y),this.normalizationFunction.applyTo(a),this.internals.nodeShapeMap?(!a.shape||!(a.shape in this.internals.nodeShapeMap))&&(a.shape=Object.keys(this.internals.nodeShapeMap)[0]):this.nodeShapeSlug&&(a.shape=this.nodeShapeSlug),this.internals.attachmentManager&&a.labelAttachment!==x&&this.internals.attachmentManager.invalidateNode(e),St(this.internals.nodesWithForcedLabels,e,pt(a)),St(this.internals.nodesWithBackdrop,e,Za(a)),R||a.size!==f||a.shape!==b||a.rotationAlignment!==T||a.labelRotationAlignment!==w||a.color!==A){var G,D;this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&a.shape&&a.shape in this.internals.nodeShapeMap?D=this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[a.shape]]:D=Rn(a.shape||"circle"),(G=this.internals.nodeDataTexture).updateNode.apply(G,[e,a.x,a.y,a.size,D].concat(oe(cr(a)),[a.color]))}this.itemBuckets.nodes.set(e,a.depth),a.depth!==y&&this.updateNodeDepthRanges(e,y,a.depth);var S=this.nodeProgramIndex[e];return S!==void 0&&(this.addNodeToProgram(e,S),this.nodeProgram.invalidateBuffers()),a.zIndex!==p}},{key:"refreshEdgeState",value:function(e){var a=this.internals.edgeDataCache[e];if(!a||this.edgeReducer){var i=a?.depth,s=a?.zIndex;this.updateEdge(e);var o=this.internals.edgeDataCache[e];i&&o.depth!==i&&this.updateEdgeDepthRanges(e,i,o.depth);var l=this.edgeProgramIndex[e];return l!==void 0&&(this.addEdgeToProgram(e,l),this.edgeProgram.invalidateBuffers()),s!==void 0&&o.zIndex!==s}var u=this.internals.graph.getEdgeAttributes(e),d=this.stateManager.getEdgeState(e),c=a.depth,h=a.zIndex,g=a.size,v=a.path,_=a.selfLoopPath,m=a.parallelPath,f=a.head,b=a.tail;Xa(this.stylesDeclaration.edges,u,d,this.stateManager.graphState,this.internals.graph,a),this.postEvaluateEdge(a,u),this.applyEdgeSpread(e,a,d),St(this.internals.edgesWithForcedLabels,e,pt(a)),this.itemBuckets.edges.set(e,a.depth),a.depth!==c&&this.updateEdgeDepthRanges(e,c,a.depth);var y=this.edgeProgramIndex[e];if(y!==void 0){var p=a.size!==g||a.path!==v||a.selfLoopPath!==_||a.parallelPath!==m||a.head!==f||a.tail!==b;if(p)this.addEdgeToProgram(e,y),this.edgeProgram.invalidateBuffers();else{var x=this.internals.graph.source(e),T=this.internals.graph.target(e),w=this.internals.nodeDataCache[x],A=this.internals.nodeDataCache[T],C=this.edgeTextureIndexCache[e];this.edgeProgram.process(mt(this.pickingState,"edge",e),y,w,A,a,C),this.edgeProgram.invalidateBuffers()}}return a.zIndex!==h}},{key:"refresh",value:function(e){var a=this,i=e?.skipIndexation!==void 0?e?.skipIndexation:!1,s=e?.schedule!==void 0?e.schedule:!1,o=!e||!e.partialGraph;if(o)this.clearEdgeIndices(),this.clearNodeIndices(),this.internals.graph.forEachNode(function(w){return a.addNode(w)}),this.edgeGroups.rebuild(),this.internals.graph.forEachEdge(function(w){return a.addEdge(w)}),this.pendingProcess="full";else{for(var l,u,d=((l=e.partialGraph)===null||l===void 0?void 0:l.nodes)||[],c=0,h=d?.length||0;c<h;c++){var g,v,_=""+d[c],m=(g=this.internals.nodeDataCache[_])===null||g===void 0?void 0:g.labelAttachment;if(this.updateNode(_),this.internals.attachmentManager&&((v=this.internals.nodeDataCache[_])!==null&&v!==void 0&&v.labelAttachment||m)&&this.internals.attachmentManager.invalidateNode(_),i){var f=this.nodeProgramIndex[_];if(f===void 0)throw new Error('Sigma: node "'.concat(_,`" can't be repaint`));this.addNodeToProgram(_,f)}}i&&d.length>0&&(this.nodeProgram.invalidateBuffers(),this.labelRenderer.labelsDirty=!0);for(var b=(e==null||(u=e.partialGraph)===null||u===void 0?void 0:u.edges)||[],y=0,p=b.length;y<p;y++){var x=""+b[y];if(this.updateEdge(x),i){var T=this.edgeProgramIndex[x];if(T===void 0)throw new Error('Sigma: edge "'.concat(x,`" can't be repaint`));this.addEdgeToProgram(x,T)}}i&&b.length>0&&(this.edgeProgram.invalidateBuffers(),this.labelRenderer.labelsDirty=!0),!i&&this.pendingProcess!=="full"&&(this.pendingProcess=b.length>0?"full":"nodes")}return s?this.scheduleRender():this.render(),this}},{key:"scheduleRender",value:function(){var e=this;return this.renderFrame||(this.renderFrame=requestAnimationFrame(function(){e.render()})),this}},{key:"scheduleRefresh",value:function(e){return this.refresh(K(K({},e),{},{schedule:!0}))}},{key:"getViewportZoomedState",value:function(e,a){var i=this.camera.getState(),s=i.ratio,o=i.angle,l=i.x,u=i.y,d=this.internals.settings,c=d.minCameraRatio,h=d.maxCameraRatio;typeof h=="number"&&(a=Math.min(a,h)),typeof c=="number"&&(a=Math.max(a,c));var g=a/s,v={x:this.width/2,y:this.height/2},_=this.viewportToFramedGraph(e),m=this.viewportToFramedGraph(v);return{angle:o,x:(_.x-m.x)*(1-g)+l,y:(_.y-m.y)*(1-g)+u,ratio:a}}},{key:"viewRectangle",value:function(){var e=this.viewportToFramedGraph({x:0,y:0}),a=this.viewportToFramedGraph({x:this.width,y:0}),i=this.viewportToFramedGraph({x:0,y:this.height});return{x1:e.x,y1:e.y,x2:a.x,y2:a.y,height:a.y-i.y}}},{key:"framedGraphToViewport",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=!!a.cameraState||!!a.viewportDimensions||!!a.graphDimensions||!!a.padding,s=a.matrix||(i?vt(a.cameraState||this.camera.getState(),a.viewportDimensions||this.getDimensions(),a.graphDimensions||this.getGraphDimensions(),a.padding||this.getStagePadding()):this.matrix),o=an(s,e);return{x:(1+o.x)*this.width/2,y:(1-o.y)*this.height/2}}},{key:"viewportToFramedGraph",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=!!a.cameraState||!!a.viewportDimensions||!!a.graphDimensions||!!a.padding,s=a.matrix||(i?vt(a.cameraState||this.camera.getState(),a.viewportDimensions||this.getDimensions(),a.graphDimensions||this.getGraphDimensions(),a.padding||this.getStagePadding(),!0):this.invMatrix),o=an(s,{x:e.x/this.width*2-1,y:1-e.y/this.height*2});return isNaN(o.x)&&(o.x=0),isNaN(o.y)&&(o.y=0),o}},{key:"viewportToGraph",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.normalizationFunction.inverse(this.viewportToFramedGraph(e,a))}},{key:"graphToViewport",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.framedGraphToViewport(this.normalizationFunction(e),a)}},{key:"graphToFramedGraph",value:function(e){return this.normalizationFunction(e)}},{key:"framedGraphToGraph",value:function(e){return this.normalizationFunction.inverse(e)}},{key:"getGraphToViewportRatio",value:function(){var e={x:0,y:0},a={x:1,y:1},i=Math.sqrt(Math.pow(e.x-a.x,2)+Math.pow(e.y-a.y,2)),s=this.graphToViewport(e),o=this.graphToViewport(a),l=Math.sqrt(Math.pow(s.x-o.x,2)+Math.pow(s.y-o.y,2));return l/i}},{key:"computeNodeExtent",value:function(){var e=this.nodeGraphCoords,a=Object.keys(e);if(!a.length)return{x:[0,1],y:[0,1]};for(var i=1/0,s=-1/0,o=1/0,l=-1/0,u=0,d=a.length;u<d;u++){var c=e[a[u]],h=c.x,g=c.y;h<i&&(i=h),h>s&&(s=h),g<o&&(o=g),g>l&&(l=g)}return{x:[i,s],y:[o,l]}}},{key:"getBBox",value:function(){return this.nodeExtent}},{key:"getCustomBBox",value:function(){return this.customBBox}},{key:"setCustomBBox",value:function(e){return this.customBBox=e,this.scheduleRender(),this}},{key:"kill",value:function(){var e,a,i,s,o;this.emit("kill"),this.removeAllListeners(),this.camera.cancelAnimation(),this.unbindCameraHandlers(),window.removeEventListener("resize",this.activeListeners.handleResize),this.mouseCaptor.kill(),this.touchCaptor.kill(),this.internals.hoverResolver.kill(),this.unbindGraphHandlers(),this.clearIndices(),this.clearState(),this.internals.nodeDataCache={},this.internals.edgeDataCache={},this.renderFrame&&(cancelAnimationFrame(this.renderFrame),this.renderFrame=null);for(var l=this.container;l.firstChild;)l.removeChild(l.firstChild);this.nodeProgram.kill(),this.nodeFramePass.kill(),this.edgeProgram.kill(),this.edgeFramePass.kill(),this.internals.labelProgram.kill(),(e=this.internals.edgeLabelProgram)===null||e===void 0||e.kill(),(a=this.internals.edgeLabelBackgroundProgram)===null||a===void 0||a.kill(),this.internals.backdropProgram.kill(),this.internals.labelBackgroundProgram.kill(),(i=this.internals.attachmentProgram)===null||i===void 0||i.kill(),(s=this.internals.attachmentManager)===null||s===void 0||s.kill(),this.internals.attachmentProgram=null,this.internals.attachmentManager=null;var u=$(this.customLayerPrograms.values()),d;try{for(u.s();!(d=u.n()).done;){var c=d.value.program;c.kill()}}catch(v){u.e(v)}finally{u.f()}if(this.customLayerPrograms.clear(),this.sdfAtlas&&(this.sdfAtlas=null),this.internals.nodeDataTexture&&(this.internals.nodeDataTexture.kill(),this.internals.nodeDataTexture=null),this.internals.nodeFrameTexture&&(this.internals.nodeFrameTexture.kill(),this.internals.nodeFrameTexture=null),this.internals.edgeDataTexture&&(this.internals.edgeDataTexture.kill(),this.internals.edgeDataTexture=null),this.internals.edgeFrameTexture&&(this.internals.edgeFrameTexture.kill(),this.internals.edgeFrameTexture=null),this.webGLContext){var h;(h=this.webGLContext.getExtension("WEBGL_lose_context"))===null||h===void 0||h.loseContext(),this.webGLContext=null}(o=this.gestureHint)===null||o===void 0||o.kill(),this.gestureHint=null,this.mouseLayer.remove();for(var g in this.extraElements)this.extraElements[g].remove();this.extraElements={}}},{key:"scaleSize",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:1,a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:this.camera.ratio;return e/this.internals.settings.zoomToSizeRatioFunction(a)*(this.getSetting("itemSizesReference")==="positions"?a*this.graphToViewportRatio:1)}},{key:"getStageCanvas",value:function(){return this.stageCanvas}},{key:"getMouseLayer",value:function(){return this.mouseLayer}}])})(Kr),Mh=zh;function Pi(r,n){return typeof r=="number"?r:(Ee(r)==="object"&&r!==null&&"attribute"in r,n)}function Wh(r){var n={},t=n.cornerRadius,e=n.rotation,a=Pi(t,0),i=Pi(e,0),s=`
`.concat(Lo,`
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
`);return{name:"diamond",glsl:s,uniforms:[{name:"u_cornerRadius",type:"float",value:a},{name:"u_rotation",type:"float",value:i}],inradiusFactor:Math.SQRT1_2}}function Bh(r){var n={},t=n.segments,e=t===void 0?16:t,a=`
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
`;return{name:"curved",segments:e,glsl:a,uniforms:[],attributes:[{name:"curvature",size:1,type:WebGL2RenderingContext.FLOAT}],variables:{curvature:{type:"number",default:0}},spread:{variable:"curvature",compute:function(s,o,l){return(s-(o-1)/2)*l}}}}function Oh(r){var n=r??{},t=n.lengthRatio,e=t===void 0?5:t,a=n.widthRatio,i=a===void 0?4:a,s=n.margin,o=s===void 0?0:s,l=`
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
`;return{name:"arrow",glsl:l,length:e,widthFactor:i,margin:o,uniforms:[],attributes:[]}}function Ir(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function Uh(r){if(Array.isArray(r))return Ir(r)}function jh(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function Hh(r,n){if(r){if(typeof r=="string")return Ir(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?Ir(r,n):void 0}}function $h(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Dt(r){return Uh(r)||jh(r)||Hh(r)||$h()}function Fn(r){"@babel/helpers - typeof";return Fn=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(n){return typeof n}:function(n){return n&&typeof Symbol=="function"&&n.constructor===Symbol&&n!==Symbol.prototype?"symbol":typeof n},Fn(r)}function Fr(r){return Fn(r)==="object"&&r!==null&&"attribute"in r}function Qo(r){return typeof r=="string"}function kn(r){return Fn(r)==="object"&&r!==null&&"attribute"in r}function Vh(r){var n=r.filter(function(m){return m.fill}).length,t=ke(n||1),e=r.flatMap(function(m,f){if(m.fill)return[];var b=m.size,y=m.mode,p=y==="pixels",x;return kn(b)?x="v_borderSize_".concat(f+1):x=ke(typeof b=="number"?b:0),p?["  float borderSize_".concat(f+1," = ").concat(x," * context.pixelToUV;")]:["  float borderSize_".concat(f+1," = context.shapeHalfSize * ").concat(x,";")]}).join(`
`),a=r.flatMap(function(m,f){return m.fill?[]:["borderSize_".concat(f+1)]}).join(" + "),i=a||"0.0",s=r.flatMap(function(m,f){return m.fill?["  float borderSize_".concat(f+1," = fillBorderSize;")]:[]}).join(`
`),o=r.map(function(m,f){return"  float boundary_".concat(f+1," = boundary_").concat(f," - borderSize_").concat(f+1,";")}).join(`
`),l=r.map(function(m,f){var b=m.color;return Fr(b)?"  vec4 borderColor_".concat(f+1," = v_borderColor_").concat(f+1,";"):"  vec4 borderColor_".concat(f+1," = u_borderColor_").concat(f+1,";")}).join(`
`),u=r.map(function(m,f){return"  borderColor_".concat(f+1,`.a *= bias;
  if (borderSize_`).concat(f+1," <= 2.0 * context.aaWidth) { borderColor_").concat(f+1," = ").concat(f===0?"borderColor_1":"borderColor_".concat(f),"; }")}).join(`
`),d=r.map(function(m,f){return f===0?`if (context.sdf > boundary_1) {
    color = borderColor_1;
  } else `:"if (context.sdf > boundary_".concat(f,` - 2.0 * context.aaWidth) {
    color = mix(borderColor_`).concat(f+1,", borderColor_").concat(f,", (context.sdf - boundary_").concat(f,` + 2.0 * context.aaWidth) / (2.0 * context.aaWidth));
  } else if (context.sdf > boundary_`).concat(f+1,`) {
    color = borderColor_`).concat(f+1,`;
  } else `)}).join(""),c=[].concat(Dt(r.flatMap(function(m,f){var b=m.color;return Fr(b)?["vec4 v_borderColor_".concat(f+1)]:[]})),Dt(r.flatMap(function(m,f){var b=m.size;return kn(b)?["float v_borderSize_".concat(f+1)]:[]}))),h=r.flatMap(function(m,f){var b=m.color;return Qo(b)?["vec4 u_borderColor_".concat(f+1)]:[]}),g=[].concat(Dt(c),Dt(h)).join(", "),v=kn(r[0].size),_=`
vec4 layer_border(`.concat(g,`) {
  const float bias = 255.0 / 254.0;

  // Calculate border sizes (using context.shapeSize and context.pixelSize)
`).concat(e,`
`).concat(v?`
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
`);return _}function qh(r){var n,t=(n=r?.borders)!==null&&n!==void 0?n:[];if(t.length===0)return{name:"border",uniforms:[],attributes:[],glsl:"vec4 layer_border() { return vec4(0.0); }"};var e=WebGL2RenderingContext,a=e.UNSIGNED_BYTE,i=e.FLOAT,s=t.flatMap(function(l,u){var d=l.color;return Qo(d)?[{name:"u_borderColor_".concat(u+1),type:"vec4",value:Jl(d)}]:[]}),o=[].concat(Dt(t.flatMap(function(l,u){var d=l.color;return Fr(d)?[{name:"borderColor_".concat(u+1),size:4,type:a,normalized:!0,source:d.attribute,defaultValue:d.default}]:[]})),Dt(t.flatMap(function(l,u){var d=l.size;return kn(d)?[{name:"borderSize_".concat(u+1),size:1,type:i,source:d.attribute,defaultValue:d.default}]:[]})));return{name:"border",uniforms:s,attributes:o,glsl:Vh(t)}}function Nr(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function Xh(r){if(Array.isArray(r))return Nr(r)}function Yh(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function Jo(r,n){if(r){if(typeof r=="string")return Nr(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?Nr(r,n):void 0}}function Kh(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Ii(r){return Xh(r)||Yh(r)||Jo(r)||Kh()}function es(r,n){if(!(r instanceof n))throw new TypeError("Cannot call a class as a function")}function Zh(r,n){if(typeof r!="object"||!r)return r;var t=r[Symbol.toPrimitive];if(t!==void 0){var e=t.call(r,n);if(typeof e!="object")return e;throw new TypeError("@@toPrimitive must return a primitive value.")}return(n==="string"?String:Number)(r)}function ts(r){var n=Zh(r,"string");return typeof n=="symbol"?n:n+""}function Qh(r,n){for(var t=0;t<n.length;t++){var e=n[t];e.enumerable=e.enumerable||!1,e.configurable=!0,"value"in e&&(e.writable=!0),Object.defineProperty(r,ts(e.key),e)}}function ns(r,n,t){return n&&Qh(r.prototype,n),Object.defineProperty(r,"prototype",{writable:!1}),r}function Nn(r){return Nn=Object.setPrototypeOf?Object.getPrototypeOf.bind():function(n){return n.__proto__||Object.getPrototypeOf(n)},Nn(r)}function rs(){try{var r=!Boolean.prototype.valueOf.call(Reflect.construct(Boolean,[],function(){}))}catch{}return(rs=function(){return!!r})()}function Jh(r){if(r===void 0)throw new ReferenceError("this hasn't been initialised - super() hasn't been called");return r}function ef(r,n){if(n&&(typeof n=="object"||typeof n=="function"))return n;if(n!==void 0)throw new TypeError("Derived constructors may only return object or undefined");return Jh(r)}function as(r,n,t){return n=Nn(n),ef(r,rs()?Reflect.construct(n,t||[],Nn(r).constructor):n.apply(r,t))}function Gr(r,n){return Gr=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(t,e){return t.__proto__=e,t},Gr(r,n)}function is(r,n){if(typeof n!="function"&&n!==null)throw new TypeError("Super expression must either be null or a function");r.prototype=Object.create(n&&n.prototype,{constructor:{value:r,writable:!0,configurable:!0}}),Object.defineProperty(r,"prototype",{writable:!1}),n&&Gr(r,n)}function tf(){var r=`#version 300 es
in vec2 a_position;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
  `;return r}var zr=[-1,1,1,1,-1,-1,1,-1],nf=new Float32Array(zr),rf=(function(r){function n(t,e,a){var i;es(this,n),i=as(this,n,[t,e,a]),i.verticesCount=zr.length/2;var s=i.normalProgram.buffer;return t.bindBuffer(t.ARRAY_BUFFER,s),t.bufferData(t.ARRAY_BUFFER,nf,t.STATIC_DRAW),t.bindBuffer(t.ARRAY_BUFFER,null),i}return is(n,r),ns(n,[{key:"getDefinition",value:function(){var e=this.getCustomLayerDefinition(),a=e.FRAGMENT_SHADER_SOURCE,i=e.CAMERA_UNIFORMS,s=e.DATA_UNIFORMS;return{UNIFORMS:[].concat(Ii(i),Ii(s)),FRAGMENT_SHADER_SOURCE:a,VERTEX_SHADER_SOURCE:tf(),VERTICES:4,METHOD:WebGL2RenderingContext.TRIANGLE_STRIP,ATTRIBUTES:[{name:"a_position",size:2,type:WebGL2RenderingContext.FLOAT}]}}},{key:"hasNothingToRender",value:function(){return!1}},{key:"setUniforms",value:function(e,a){this.setCameraUniforms(e,a)}},{key:"cacheData",value:function(){var e=this.normalProgram.gl;e.useProgram(this.normalProgram.program),this.cacheDataUniforms(this.normalProgram)}},{key:"render",value:function(e){this.bindProgram(this.normalProgram),this.renderProgram(e,this.normalProgram),this.unbindProgram(this.normalProgram)}},{key:"drawWebGL",value:function(e,a){var i=a.gl;i.drawArrays(e,0,zr.length/2)}},{key:"bindProgram",value:function(e){var a=this,i=e.gl,s=e.buffer;i.bindBuffer(i.ARRAY_BUFFER,s);var o=0;this.ATTRIBUTES.forEach(function(l){return o+=a.bindAttribute(l,e,o)})}}])})(ct),af=0;function of(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:"webgl-layer-".concat(af++);return n.addCustomLayerProgram(e,r,function(a){return new t(a,null,n)}),function(){return n.removeCustomLayerProgram(e)}}function sf(r,n,t){return(n=ts(n))in r?Object.defineProperty(r,n,{value:t,enumerable:!0,configurable:!0,writable:!0}):r[n]=t,r}function lf(r){if(Array.isArray(r))return r}function uf(r,n){var t=r==null?null:typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(t!=null){var e,a,i,s,o=[],l=!0,u=!1;try{if(i=(t=t.call(r)).next,n!==0)for(;!(l=(e=i.call(t)).done)&&(o.push(e.value),o.length!==n);l=!0);}catch(d){u=!0,a=d}finally{try{if(!l&&t.return!=null&&(s=t.return(),Object(s)!==s))return}finally{if(u)throw a}}return o}}function df(){throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Fi(r,n){return lf(r)||uf(r,n)||Jo(r,n)||df()}function Ni(r,n){var t=Object.keys(r);if(Object.getOwnPropertySymbols){var e=Object.getOwnPropertySymbols(r);n&&(e=e.filter(function(a){return Object.getOwnPropertyDescriptor(r,a).enumerable})),t.push.apply(t,e)}return t}function Gi(r){for(var n=1;n<arguments.length;n++){var t=arguments[n]!=null?arguments[n]:{};n%2?Ni(Object(t),!0).forEach(function(e){sf(r,e,t[e])}):Object.getOwnPropertyDescriptors?Object.defineProperties(r,Object.getOwnPropertyDescriptors(t)):Ni(Object(t)).forEach(function(e){Object.defineProperty(r,e,Object.getOwnPropertyDescriptor(t,e))})}return r}function cf(){return`#version 300 es
precision mediump float;

uniform vec4 u_color;

out vec4 fragColor;

void main() {
  // Premultiply alpha to match sigma's (ONE, ONE_MINUS_SRC_ALPHA) blend mode
  fragColor = vec4(u_color.rgb * u_color.a, u_color.a);
}
`}var hf={color:"rgba(255, 255, 255, 0.5)"};function ff(r){var n=Gi(Gi({},hf),r||{}),t=n.color,e=bt(t),a=Fi(e,4),i=a[0],s=a[1],o=a[2],l=a[3],u=(function(d){function c(){return es(this,c),as(this,c,arguments)}return is(c,d),ns(c,[{key:"getCustomLayerDefinition",value:function(){return{FRAGMENT_SHADER_SOURCE:cf(),DATA_UNIFORMS:[],CAMERA_UNIFORMS:["u_color"]}}},{key:"cacheDataUniforms",value:function(g){}},{key:"setCameraUniforms",value:function(g,v){var _=v.gl,m=v.uniformLocations;_.uniform4f(m.u_color,i/255,s/255,o/255,l/255)}}])})(rf);return u.setColor=function(d){var c=bt(d),h=Fi(c,4);i=h[0],s=h[1],o=h[2],l=h[3]},u}const gf={0:"#1e56a0",1:"#0f766e",2:"#d97706",3:"#7c3aed",4:"#0284c7",5:"#be185d"},vf={0:"#60a5fa",1:"#34d399",2:"#fbbf24",3:"#c4b5fd",4:"#38bdf8",5:"#fb7185"},Ln={directed:"#3b82f6",undirected:"#8b5cf6"},mr='Inter, "Noto Sans SC", "PingFang SC", system-ui, sans-serif',pf=new Set(["prerequisite","causality","causal","depends_on","depends","supports","support","derives","extends","part_of","contains","precedes","leads_to","explains","example"]);function mf(r,n){return typeof n=="boolean"?n:r?pf.has(r.toLowerCase()):!1}function br(r){let n=2166136261;for(let t=0;t<r.length;t+=1)n^=r.charCodeAt(t),n=Math.imul(n,16777619);return(n>>>0)/4294967295}function zi(r){return r.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;")}function bf(r,n=18){const t=r.replace(/\s+/g," ").trim();return t.length<=n?t:`${t.slice(0,n-1)}…`}function yr(r,n){return r<=28?Number.POSITIVE_INFINITY:n>=1?Math.min(10,Math.max(4,Math.ceil(r*.04))):n>=.65?22:n>=.4?55:n>=.24?130:Number.POSITIVE_INFINITY}function yf(r){const n=r?.mastery;return n==="weak"||n==="forgotten"?"needs_review":n==="stable"||n==="strong"?"mastered":n==="new"||n==="learning"||n==="medium"?"learning":typeof r?.retrievability=="number"&&Number.isFinite(r.retrievability)?r.retrievability<.5?"needs_review":r.retrievability>=.8?"mastered":"learning":"unseen"}function xf(r,n,t){switch(r){case"needs_review":return{borderColor:n?"#fbbf24":"#d97706",borderSize:.19,dotColor:n?"#fbbf24":"#d97706"};case"mastered":return{borderColor:n?"#34d399":"#16794c",borderSize:.14,dotColor:n?"#34d399":"#16794c"};case"learning":return{borderColor:t,borderSize:.08,dotColor:n?"#60a5fa":"#1e56a0"};default:return{borderColor:n?"#333845":"#d6dbe5",borderSize:.11,dotColor:n?"#6b7280":"#8b92a1"}}}const _f=ie.forwardRef(function({data:n,dark:t,domainFilter:e,edgeKindFilter:a="all",egoDepth:i=1,timelapseVisibleIds:s=null,timelapseHighlightId:o=null,query:l,selectedId:u,pathNodeIds:d,pathEdgeIds:c,onSelect:h,onCommunitiesChange:g,onConceptCommunityMapChange:v,onFallbackList:_},m){const f=ie.useRef(null),b=ie.useRef(null),y=ie.useRef(null),p=ie.useRef(null),[x,T]=ie.useState(null),[w,A]=ie.useState(null),C=ie.useRef(h);C.current=h;const R=ie.useRef(s);R.current=s;const G=t?vf:gf,D=t?"#15171c":"#f5f4f0",S=t?"#1b1d23":"#ffffff",z=t?"#f2f0ea":"#17181c",M=t?"#60a5fa":"#1d4ed8",P=ie.useMemo(()=>{const N=new Map;for(const q of n.concepts)N.set(q.id,q);return N},[n.concepts]),{graph:E,communities:I,conceptCommunityMap:F,minScore:B,maxScore:V,graphSpan:H}=ie.useMemo(()=>{const N=new Re({type:"directed",multi:!1}),q=n.concepts,X=n.links,se=n.domains,le=new Set(q.map(U=>U.domain_id).filter(U=>!!U)),Ae=se.length>=2&&le.size>=2,ve=new Map,re=new Map;se.forEach((U,ee)=>{ve.set(U.id,ee%6),re.set(U.id,U.name)});const Z=Math.PI*(3-Math.sqrt(5));q.forEach((U,ee)=>{const ce=12+Math.sqrt(ee+1)*18,he=ee*Z+br(U.id)*.45,me=U.domain_id?re.get(U.domain_id):void 0,pe=yf(U.mastery),Le=xf(pe,t,S),Ge=!!(U.mastery?.mastery&&U.mastery.mastery!=="unseen")||typeof U.mastery?.retrievability=="number"&&Number.isFinite(U.mastery.retrievability)||!!(U.mastery?.review_count&&U.mastery.review_count>0),O=typeof U.mastery?.retrievability=="number"&&Number.isFinite(U.mastery.retrievability)?Math.round(Math.max(0,Math.min(1,U.mastery.retrievability))*100):null,ne=Ge?O!=null?`${Rt(U.mastery?.mastery)} ${O}%`:Rt(U.mastery?.mastery):"已收录",Ce=[me,ne,`${U.mention_count??1} 次提及`].filter(Boolean);N.addNode(U.id,{x:Math.cos(he)*ce,y:Math.sin(he)*ce,score:1,rank:ee,label:bf(U.canonical_label,18),fullLabel:U.canonical_label,metaText:Ce.join(" · "),modularityClass:0,communityId:U.domain_id||"unassigned",domainId:U.domain_id||"unassigned",degree:0,mentions:U.mention_count??1,masteryTier:pe,masteryDotColor:Le.dotColor,borderColor:Le.borderColor,borderSize:Le.borderSize})});const te=new Set;for(const U of X){if(!N.hasNode(U.from_concept)||!N.hasNode(U.to_concept)||U.from_concept===U.to_concept)continue;const ee=`${U.from_concept}__${U.to_concept}`;if(te.has(ee))continue;te.add(ee);const ce=mf(U.relation_type,U.directed==null?void 0:!!U.directed);N.addEdgeWithKey(U.id,U.from_concept,U.to_concept,{edgeKind:ce?"directed":"undirected",relationType:U.relation_type||"related",label:Wi(U.relation_type||"related"),linkId:U.id})}const ue=[];if(Ae){const U=new Map;N.forEachNode((ce,he)=>{const me=he.domainId,pe=ve.get(me)??5;N.setNodeAttribute(ce,"communityId",me),N.setNodeAttribute(ce,"modularityClass",pe),U.set(me,(U.get(me)??0)+1)}),se.forEach((ce,he)=>{const me=U.get(ce.id)??0;me>0&&ue.push({id:ce.id,label:ce.name,color:G[he%6],count:me,source:"domain"})});const ee=U.get("unassigned")??0;ee>0&&ue.push({id:"unassigned",label:"未归类概念",color:G[5],count:ee,source:"domain"})}else if(N.order>0){let U={};if(N.size>0)try{U=Wl(N,{resolution:1.05})}catch{U={}}const ee=new Map,ce=new Map;N.forEachNode((me,pe)=>{const Le=U[me]??0,Ge=`louvain-${Le}`;N.setNodeAttribute(me,"communityId",Ge),N.setNodeAttribute(me,"modularityClass",Le%6),ee.set(Ge,(ee.get(Ge)??0)+1);const O=N.degree(me)*2+pe.mentions,ne=ce.get(Ge);(!ne||O>ne.score)&&ce.set(Ge,{label:pe.label,score:O})}),[...ee.entries()].sort((me,pe)=>pe[1]-me[1]).forEach(([me,pe],Le)=>{const Ge=Number.parseInt(me.replace("louvain-",""),10)||Le,O=ce.get(me)?.label;ue.push({id:me,label:O?`${O} 社区`:`社区 ${Le+1}`,color:G[Ge%6],count:pe,source:"louvain"})})}const J=new Map;ue.forEach((U,ee)=>J.set(U.id,ee));const j=Math.max(1,ue.length);N.forEachNode((U,ee)=>{const he=(J.get(ee.communityId)??0)/j*Math.PI*2,me=j>1?42:0,pe=Math.cos(he)*me,Le=Math.sin(he)*me,Ge=12+br(U+"r")*26,O=br(U+"a")*Math.PI*2;N.setNodeAttribute(U,"x",pe+Math.cos(O)*Ge),N.setNodeAttribute(U,"y",Le+Math.sin(O)*Ge)});let W=1/0,ge=-1/0;if(N.forEachNode((U,ee)=>{const ce=N.degree(U),he=ce*1.4+Math.log1p(Math.max(0,ee.mentions))*2;N.setNodeAttribute(U,"degree",ce),N.setNodeAttribute(U,"score",he),he<W&&(W=he),he>ge&&(ge=he)}),Number.isFinite(W)||(W=0),(!Number.isFinite(ge)||ge<=W)&&(ge=W+1),N.nodes().sort((U,ee)=>{const ce=N.getNodeAttributes(U),he=N.getNodeAttributes(ee);return he.score!==ce.score?he.score-ce.score:he.degree!==ce.degree?he.degree-ce.degree:he.mentions!==ce.mentions?he.mentions-ce.mentions:U.localeCompare(ee)}).forEach((U,ee)=>{N.setNodeAttribute(U,"rank",ee)}),N.order>=2){const U=N.order<=40,ee=N.order>500?80:U?180:140;$l.assign(N,{iterations:ee,settings:{gravity:U?1.8:1,scalingRatio:U?5.5:N.order>100?14:9.5,barnesHutOptimize:N.order>160,strongGravityMode:U,slowDown:1.4,adjustSizes:U,outboundAttractionDistribution:!0}})}let _e=1/0,fe=-1/0,be=1/0,we=-1/0;N.forEachNode((U,ee)=>{ee.x<_e&&(_e=ee.x),ee.x>fe&&(fe=ee.x),ee.y<be&&(be=ee.y),ee.y>we&&(we=ee.y)});const Ye=Number.isFinite(_e)&&Number.isFinite(fe)?Math.max(20,fe-_e,we-be):100,de=new Map;for(const U of ue)de.set(U.id,U);const Se={};return N.forEachNode((U,ee)=>{const ce=de.get(ee.communityId);ce&&(Se[U]={id:ce.id,label:ce.label,color:ce.color})}),{graph:N,communities:ue,conceptCommunityMap:Se,minScore:W,maxScore:ge,graphSpan:Ye}},[n,t,G,S]);return ie.useEffect(()=>{g?.(I)},[I,g]),ie.useEffect(()=>{v?.(F)},[F,v]),ie.useEffect(()=>{const N=f.current;if(!N)return;A(null);const X=document.createElement("canvas").getContext("2d");function se({attributes:de}){const Se=String(de.metaText||"").trim();if(!Se)return null;const U=typeof de.masteryDotColor=="string"&&de.masteryDotColor?de.masteryDotColor:z,ee=11;let ce=Se.length*10+22;return X&&(X.font=`${ee}px ${mr}`,ce=Math.ceil(X.measureText(Se).width)+22),{type:"svg",svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${ce}" height="19">
            <circle cx="6" cy="9.5" r="3" fill="${zi(U)}" />
            <text x="14" y="13" font-family='${mr}' font-size="${ee}" fill="${z}" opacity="0.82">${zi(Se)}</text>
          </svg>`}}const le=E.order>80?.78:E.order>30?.94:1.15,Ae=H*.0085*le,ve=H*.025*le,re=H*.0022*le,Z=H*.0046*le,te=()=>new Mh(E,N,{customNodeState:{status:"normal"},customEdgeState:{status:"normal"},customGraphState:{hasActiveSubgraph:!1,labelLimit:yr(E.order,1)},primitives:{depthLayers:["edges","nodes","overlay","activeEdges","activeNodes","focusedNodes"],nodes:{shapes:[Wh()],variables:{borderColor:{type:"color",default:S},borderSize:{type:"number",default:.11}},layers:[go(),qh({borders:[{size:{attribute:"borderSize",default:.11},color:{attribute:"borderColor",default:S},mode:"relative"},{size:.07,color:S,mode:"relative"},{size:0,fill:!0,color:{attribute:"color"}}]})],labelAttachments:{conceptMeta:se}},edges:{paths:[vo(),Bh(),po()],extremities:[Oh({lengthRatio:6,widthRatio:4})],layers:[zt()]}},styles:{stage:{background:D},nodes:[ja.nodes,{color:{attribute:"modularityClass",dict:G},labelFont:mr,labelSize:12,labelColor:z,backdropColor:S,backdropBorderColor:t?"#3b352c":"#ded5c4",backdropBorderWidth:1,backdropCornerRadius:10,backdropShadowColor:t?"rgba(0, 0, 0, 0.42)":"rgba(42, 32, 18, 0.12)",backdropLabelPadding:10,labelBackgroundColor:`${S}cc`,labelBackgroundPadding:3,size:{attribute:"score",min:Ae,max:ve,minValue:B,maxValue:V}},{matchState:"status",cases:{normal:{depth:"nodes"},active:{depth:"activeNodes"}}},{when:(de,{status:Se,isHovered:U,isHighlighted:ee},{hasActiveSubgraph:ce,labelLimit:he})=>!U&&!ee&&!(ce&&Se==="active")&&typeof de.rank=="number"&&de.rank>=he,then:{labelVisibility:"hidden"}},{when:(de,{isHovered:Se,isHighlighted:U})=>Se||U,then:{depth:"focusedNodes",labelVisibility:"visible",labelAttachment:"conceptMeta",backdropVisibility:"visible"}},{when:(de,{status:Se},{hasActiveSubgraph:U})=>U&&Se==="normal",then:{labelVisibility:"hidden"}}],edges:[ja.edges,{depth:"edges",path:"straight",parallelPath:"curved",selfLoopPath:"loop",opacity:t?.36:.3,size:re,color:{attribute:"edgeKind",dict:Ln}},{matchData:"edgeKind",cases:{directed:{head:"arrow"}}},{matchState:"status",cases:{direct:{depth:"activeEdges",opacity:1,size:Z},indirect:{depth:"activeEdges",opacity:.5,size:Z*.85},path:{depth:"activeEdges",opacity:1,size:Z*1.35,color:M}}}]},settings:{itemSizesReference:"positions",renderLabels:!0,renderEdgeLabels:E.size<=60,labelDensity:.16,labelGridCellSize:160,labelRenderedSizeThreshold:E.order>100?7:5,stagePadding:68,minCameraRatio:.05,maxCameraRatio:4.5,allowInvalidContainer:!0}});let ue;try{ue=te()}catch(de){A(de instanceof Error?de.message:"WebGL 星图渲染初始化失败");return}const J=ff({color:`${D}00`});of("overlay",ue,J),y.current=ue,p.current=J;let j=yr(E.order,ue.getCamera().getState().ratio);const W=()=>{const de=ue.getCamera().getState().ratio,Se=yr(E.order,de);Se!==j&&(j=Se,ue.setGraphState({labelLimit:Se}))},ge=()=>{const de=b.current;if(!de)return;const Se=ue.getCamera().getState().ratio,U=R.current,ee=new Map;E.forEachNode((he,me)=>{if(U&&!U.has(he))return;const pe=ue.getNodeDisplayData(he);if(!pe)return;const Le=ee.get(me.communityId)??[];Le.push({x:pe.x,y:pe.y}),ee.set(me.communityId,Le)}),de.querySelectorAll("[data-cluster-wm]").forEach(he=>{const me=he.dataset.clusterWm||"",pe=ee.get(me);if(!pe||pe.length<2||Se<.42){he.style.opacity="0";return}let Le=0,Ge=-1/0;for(const ne of pe)Le+=ne.x,ne.y>Ge&&(Ge=ne.y);const O=ue.graphToViewport({x:Le/pe.length,y:Ge});he.style.transform=`translate3d(${Math.round(O.x)}px, ${Math.round(O.y-26)}px, 0) translate(-50%, -100%)`,he.style.opacity=Se<.6?"0.48":"0.84"})},Te=({node:de})=>{const Se=P.get(de)??null;C.current(Se)},_e=()=>{C.current(null)},fe=({node:de})=>{T(de),N.style.cursor="pointer"},be=()=>{T(null),N.style.cursor="grab"},we=de=>{de.preventDefault(),A("浏览器 WebGL 上下文已暂停")};ue.on("clickNode",Te),ue.on("clickStage",_e),ue.on("enterNode",fe),ue.on("leaveNode",be),ue.on("afterRender",ge),ue.getCamera().on("updated",W),W(),ge();const Ye=N.querySelectorAll("canvas");return Ye.forEach(de=>de.addEventListener("webglcontextlost",we)),()=>{Ye.forEach(de=>de.removeEventListener("webglcontextlost",we)),ue.kill(),y.current=null,p.current=null}},[E,t,D,S,z,M,G,B,V,H,P]),ie.useEffect(()=>{const N=y.current,q=p.current;if(!N||!q)return;const X=l.trim().toLowerCase(),se=d.length>0,le=new Set(d),Ae=new Set(c),ve=x||u,re=e!=="all",Z=a!=="all",te=!!X,ue=s!==null,J=!!(ve||se||re||Z||te||ue);if(ue&&s)E.forEachNode(j=>{const W=s.has(j);N.setNodeState(j,{status:W?"active":"normal",isHighlighted:!!(o&&j===o&&W)})}),E.forEachEdge((j,W,ge,Te)=>{const fe=(!Z||W.edgeKind===a)&&s.has(ge)&&s.has(Te);N.setEdgeState(j,{status:fe?"direct":"normal"})});else if(se)E.forEachNode(j=>{const W=le.has(j);N.setNodeState(j,{status:W?"active":"normal",isHighlighted:W})}),E.forEachEdge((j,W,ge,Te)=>{const _e=Ae.has(W.linkId)||le.has(ge)&&le.has(Te);N.setEdgeState(j,{status:_e?"path":"normal"})});else if(ve&&E.hasNode(ve)){const j=new Set(E.neighbors(ve)),W=new Set([ve,...j]);if(i===2)for(const ge of j)for(const Te of E.neighbors(ge))W.add(Te);E.forEachNode(ge=>{const Te=W.has(ge);N.setNodeState(ge,{status:Te?"active":"normal",isHighlighted:ge===u})}),E.forEachEdge((ge,Te,_e,fe)=>{if(Z&&Te.edgeKind!==a){N.setEdgeState(ge,{status:"normal"});return}let be="normal";_e===ve||fe===ve?be="direct":W.has(_e)&&W.has(fe)&&(be="indirect"),N.setEdgeState(ge,{status:be})})}else if(re||te||Z){const j=new Set,W=new Set;Z&&E.forEachEdge((ge,Te,_e,fe)=>{Te.edgeKind===a&&(W.add(_e),W.add(fe))}),E.forEachNode((ge,Te)=>{const _e=!re||Te.communityId===e||Te.domainId===e,fe=!te||Te.label.toLowerCase().includes(X),be=!Z||W.has(ge),we=_e&&fe&&be;we&&j.add(ge),N.setNodeState(ge,{status:we?"active":"normal",isHighlighted:te&&we})}),E.forEachEdge((ge,Te,_e,fe)=>{const we=(!Z||Te.edgeKind===a)&&j.has(_e)&&j.has(fe);N.setEdgeState(ge,{status:we?Z?"direct":"indirect":"normal"})})}else E.forEachNode(j=>{N.setNodeState(j,{status:"normal",isHighlighted:!1})}),E.forEachEdge(j=>{N.setEdgeState(j,{status:"normal"})});q.setColor(J?`${D}cc`:`${D}00`),N.setGraphState({hasActiveSubgraph:J})},[E,x,u,e,a,i,s,o,l,d,c,D]),ie.useImperativeHandle(m,()=>({zoomIn:()=>{y.current?.getCamera().zoomIn({duration:dn(240),factor:1.5})},zoomOut:()=>{y.current?.getCamera().zoomOut({duration:dn(240),factor:1.5})},fit:()=>{y.current?.getCamera().reset({duration:dn(320)})},focus:N=>{const q=y.current;if(!q)return;const X=q.getNodeDisplayData(N);X&&q.getCamera().animate({x:X.x,y:X.y,ratio:.36},{duration:dn(420)})}}),[]),w?k.jsxs("div",{className:"h-full w-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-[var(--bg-app)]",children:[k.jsx("p",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"当前环境暂不支持 WebGL 星图渲染"}),k.jsx("p",{className:"text-xs text-[var(--ink-muted)] max-w-sm",children:w}),_?k.jsx("button",{type:"button",onClick:_,className:"px-4 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity",children:"切换至列表视图"}):null]}):k.jsxs("div",{className:"w-full h-full relative overflow-hidden",children:[k.jsx("div",{ref:f,"aria-label":"概念星图 WebGL 画布","data-sigma-canvas":"true",className:"w-full h-full relative select-none cursor-grab active:cursor-grabbing",style:{backgroundColor:D}}),k.jsx("div",{ref:b,"aria-hidden":"true",className:"pointer-events-none absolute inset-0 overflow-hidden",children:I.slice(0,10).map(N=>k.jsxs("span",{"data-cluster-wm":N.id,className:"reader-serif pointer-events-none select-none absolute left-0 top-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs tracking-widest whitespace-nowrap transition-opacity duration-200",style:{opacity:0,backgroundColor:t?"rgba(27, 29, 35, 0.72)":"rgba(245, 244, 240, 0.78)",color:t?"#d8cfc0":"#564c40",border:`1px solid ${N.color}38`},children:[k.jsx("i",{className:"h-1.5 w-1.5 rotate-45 shrink-0",style:{backgroundColor:N.color}}),k.jsx("span",{children:N.label})]},N.id))})]})});function Mi(r){const n=r?.mastery,t=typeof r?.review_count=="number"?r.review_count:0,e=r?.retrievability,a=typeof e=="number"&&Number.isFinite(e)?Math.round(Math.max(0,Math.min(1,e))*100):null;if(!(!!n&&n!=="unseen"||a!=null||t>0))return{reviewed:!1,badgeLabel:"已收录",badgeVariant:"neutral",retrievabilityPct:null,stageSteps:0,reviewCount:0,toneColor:"var(--ink-muted)",hintText:"已收录入个人概念图谱，可结合原文持续追问梳理"};if(n==="forgotten"||n==="weak")return{reviewed:!0,badgeLabel:Rt(n),badgeVariant:n==="forgotten"?"danger":"warning",retrievabilityPct:a,stageSteps:1,reviewCount:t,toneColor:"var(--warn)",hintText:"可结合原文证据重新梳理核心脉络"};if(n==="stable"||n==="strong")return{reviewed:!0,badgeLabel:Rt(n),badgeVariant:"success",retrievabilityPct:a,stageSteps:n==="strong"?4:3,reviewCount:t,toneColor:"var(--ok)",hintText:n==="strong"?"已与多篇资料建立稳固关联":"理解结构较为稳固"};if(n==="new"||n==="learning"||n==="medium")return{reviewed:!0,badgeLabel:Rt(n),badgeVariant:"brand",retrievabilityPct:a,stageSteps:n==="medium"?2:1,reviewCount:t,toneColor:"var(--accent)",hintText:"正在形成跨文档联结，可在工作台继续深挖"};const s=a==null?1:a>=85?4:a>=70?3:a>=45?2:1,o=a==null?"brand":a>=70?"success":a>=45?"brand":"warning",l=a==null?"var(--accent)":a>=70?"var(--ok)":a>=45?"var(--accent)":"var(--warn)";return{reviewed:!0,badgeLabel:n?Rt(n):a!=null&&a<50?"待深挖":"已联结",badgeVariant:o,retrievabilityPct:a,stageSteps:s,reviewCount:t,toneColor:l,hintText:a!=null&&a<50?"可结合原文证据继续深化理解":"已与资料库建立联结，可持续深挖"}}function Wf(){const[r,n]=os(),{data:t,isLoading:e,isError:a,error:i,refetch:s,isFetching:o}=ss(),l=$n(O=>O.resolvedTheme),u=$n(O=>O.setImportOpen),d=$n(O=>O.pushToast),c=r.get("concept"),{data:h,isLoading:g}=ls(c),v=ie.useRef(null),[_,m]=ie.useState("all"),[f,b]=ie.useState("all"),[y,p]=ie.useState(1),[x,T]=ie.useState(!1),[w,A]=ie.useState(!1),[C,R]=ie.useState(0),[G,D]=ie.useState(""),[S,z]=ie.useState("canvas"),[M,P]=ie.useState(!0),[E,I]=ie.useState([]),[F,B]=ie.useState({}),[V,H]=ie.useState(!1),[N,q]=ie.useState(""),[X,se]=ie.useState(""),[le,Ae]=ie.useState(!1),[ve,re]=ie.useState(""),[Z,te]=ie.useState(null),[ue,J]=ie.useState(!1),j=t?.concepts??[],W=t?.links??[],ge=t?.domains??[],Te=ie.useMemo(()=>j.map(O=>({value:O.id,label:O.canonical_label})),[j]),_e=ie.useMemo(()=>{const O=new Map;for(const ne of ge)O.set(ne.id,ne.name);return O},[ge]),fe=ie.useMemo(()=>[...j].sort((O,ne)=>{const Ce=O.created_at||"",Bt=ne.created_at||"";return Ce&&Bt&&Ce!==Bt?Ce.localeCompare(Bt):(ne.mention_count??0)-(O.mention_count??0)}),[j]),be=ie.useMemo(()=>fe.map(O=>O.id),[fe]);ie.useEffect(()=>{if(!w||!x||be.length===0)return;const O=Math.max(1,Math.ceil(be.length/40)),ne=window.setInterval(()=>{R(Ce=>Ce>=be.length?(A(!1),be.length):Math.min(be.length,Ce+O))},190);return()=>window.clearInterval(ne)},[w,x,be.length]);const we=fe.length>0?Math.min(fe.length,Math.max(1,C)):0,Ye=ie.useMemo(()=>!x||we===0?null:new Set(be.slice(0,we)),[x,be,we]),de=ie.useMemo(()=>!x||we===0?null:fe[we-1]??null,[x,fe,we]),Se=ie.useMemo(()=>{if(!de)return null;const O=F[de.id];if(O)return O;if(de.domain_id){const ne=_e.get(de.domain_id);if(ne)return{label:ne,color:"var(--accent)"}}return null},[de,F,_e]),U=ie.useMemo(()=>j.find(O=>O.id===c)??null,[j,c]),ee=ie.useMemo(()=>{if(!U)return null;const O=F[U.id];if(O)return O;if(U.domain_id){const ne=_e.get(U.domain_id);if(ne)return{label:ne,color:"var(--accent)"}}return null},[U,F,_e]),ce=ie.useMemo(()=>{if(!U)return null;const O=h?.concept?.mastery??U.mastery;return Mi(O)},[U,h]),he=ie.useMemo(()=>{const O=G.trim().toLowerCase();return j.filter(ne=>{if(_!=="all"){if(_.startsWith("louvain-")){const Ce=F[ne.id];if(Ce&&Ce.id!==_)return!1}else if((ne.domain_id||"unassigned")!==_)return!1}return O?ne.canonical_label.toLowerCase().includes(O)||(ne.summary||ne.description||"").toLowerCase().includes(O):!0})},[j,F,_,G]),me=ie.useMemo(()=>{const O=G.trim().toLowerCase();return O?j.filter(ne=>ne.canonical_label.toLowerCase().includes(O)).slice(0,6):[]},[j,G]),pe=ie.useCallback(O=>{const ne=new URLSearchParams(r);O?ne.set("concept",O.id):ne.delete("concept"),n(ne,{replace:!0}),O&&v.current?.focus(O.id)},[r,n]);ie.useEffect(()=>{if(!U||V)return;const O=ne=>{if(ne.key!=="Escape"||ne.defaultPrevented)return;const Ce=ne.target;Ce&&(Ce.tagName==="INPUT"||Ce.tagName==="TEXTAREA"||Ce.isContentEditable)||pe(null)};return window.addEventListener("keydown",O),()=>window.removeEventListener("keydown",O)},[U,V,pe]);const Le=async()=>{if(!N||!X||N===X){re("请选择两个不同的起点和终点概念。");return}Ae(!0),re("");try{const O=await fa.conceptPath(N,X);te({labels:O.path.map(ne=>ne.canonical_label),nodeIds:O.path.map(ne=>ne.id),edgeIds:O.relations.map(ne=>ne.id),explanation:O.explanation||""})}catch(O){te(null),re(qn(O,"这两个概念之间暂未找到连通路径。"))}finally{Ae(!1)}},Ge=async()=>{J(!0);try{await fa.galaxyDomainRefresh(),await s(),d({kind:"success",title:"已提交领域聚类刷新"})}catch(O){d({kind:"error",title:"领域刷新失败",description:qn(O)})}finally{J(!1)}};return k.jsx(_s,{children:k.jsxs("div",{className:"flex flex-col h-full min-h-0 overflow-hidden bg-[var(--bg-app)]",children:[k.jsx(us,{title:"概念星图",subtitle:j.length>0?`${j.length} 概念 · ${W.length} 连线`:void 0,center:j.length>0?k.jsx(va,{value:S,onValueChange:z,ariaLabel:"切换星图画布或列表视图",items:[{value:"canvas",label:"星图",icon:k.jsx(la,{className:"h-3.5 w-3.5"})},{value:"list",label:"列表",icon:k.jsx(Ts,{className:"h-3.5 w-3.5"})}]}):void 0,actions:j.length>0?k.jsxs(k.Fragment,{children:[k.jsxs(bs,{open:V,onOpenChange:H,children:[k.jsx(ys,{asChild:!0,children:k.jsxs(tt,{size:"sm",variant:V||Z?"secondary":"ghost",disabled:j.length<2,children:[k.jsx(ws,{className:"h-3.5 w-3.5"}),"路径探索"]})}),k.jsxs(xs,{align:"end",side:"bottom",sideOffset:8,className:"w-80 space-y-2.5",style:{maxWidth:"calc(100vw - 2rem)"},children:[k.jsxs("div",{className:"flex items-center justify-between",children:[k.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"概念最短路径探索"}),k.jsx("button",{type:"button","aria-label":"关闭路径探索",onClick:()=>H(!1),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:k.jsx(Ot,{className:"h-3.5 w-3.5"})})]}),k.jsxs("div",{className:"grid grid-cols-1 gap-2",children:[k.jsx(ga,{ariaLabel:"起点概念",value:j.some(O=>O.id===N)?N:"",onValueChange:q,options:Te,placeholder:"选择起点概念…"}),k.jsx(ga,{ariaLabel:"终点概念",value:j.some(O=>O.id===X)?X:"",onValueChange:se,options:Te,placeholder:"选择终点概念…"})]}),k.jsxs("div",{className:"flex items-center gap-2",children:[k.jsxs(tt,{size:"sm",variant:"primary",disabled:le,onClick:()=>{Le()},children:[le?k.jsx(Vn,{className:"h-3 w-3 animate-spin"}):null,"查找路径"]}),Z?k.jsx(tt,{size:"sm",variant:"ghost",onClick:()=>{te(null),re("")},children:"清除高亮"}):null]}),ve?k.jsx("p",{className:"text-xs text-[var(--danger)]",children:ve}):null,Z?k.jsxs("div",{className:"rounded-xl bg-[var(--accent-soft)] p-2.5 text-xs text-[var(--ink-secondary)]",children:[k.jsx("p",{className:"font-medium text-[var(--accent)]",children:Z.labels.join(" → ")}),Z.explanation?k.jsx("p",{className:"mt-1 text-xs leading-relaxed",children:Z.explanation}):null]}):null]})]}),S==="canvas"?k.jsxs(tt,{size:"sm",variant:x?"secondary":"ghost",disabled:j.length<2,onClick:()=>{x?(T(!1),A(!1)):(pe(null),te(null),R(1),T(!0),A(!0))},children:[w?k.jsx(pa,{className:"h-3.5 w-3.5"}):k.jsx(ma,{className:"h-3.5 w-3.5"}),"生长回放"]}):null]}):void 0}),k.jsxs("div",{className:"flex-1 min-h-0 flex overflow-hidden",children:[k.jsxs("div",{className:"flex-1 min-w-0 h-full relative overflow-hidden",children:[e?k.jsxs("div",{className:"h-full flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]",children:[k.jsx(Vn,{className:"h-4 w-4 animate-spin"}),"正在构建 WebGL 概念星图…"]}):a?k.jsx(ua,{icon:k.jsx(ds,{className:"h-5 w-5 text-[var(--danger)]"}),title:"星图读取失败",description:qn(i),action:k.jsx(tt,{size:"sm",onClick:()=>{s()},children:"重试"})}):j.length===0?k.jsx(ua,{illustration:k.jsx(ms,{}),title:"还没有全局概念",description:"导入资料并生成知识脉络后，跨文档的概念网络会自动在这里汇聚成矿物星图。",action:k.jsxs("div",{className:"flex flex-wrap items-center justify-center gap-2",children:[k.jsxs(tt,{variant:"primary",size:"sm",onClick:()=>u(!0),children:[k.jsx(da,{className:"h-3.5 w-3.5"}),"导入资料"]}),k.jsx(Ut,{to:"/sources",className:"inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:"前往书架与资料"}),k.jsx(Ut,{to:"/knowledge",className:"inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:"前往线索白板"})]})}):S==="list"?k.jsxs("div",{className:"h-full overflow-y-auto py-6 px-4 sm:px-8 max-w-4xl mx-auto space-y-3",children:[k.jsxs("div",{className:"v2-paper-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5",children:[k.jsxs("label",{className:"relative flex-1 min-w-48",children:[k.jsx(ca,{className:"h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"}),k.jsx("input",{value:G,onChange:O=>D(O.target.value),placeholder:"筛选列表中的概念或摘要…","aria-label":"筛选星图概念列表",className:"w-full h-8 pl-8 pr-7 rounded-full bg-[var(--bg-app)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"}),G?k.jsx("button",{type:"button","aria-label":"清空搜索",onClick:()=>D(""),className:"absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",children:k.jsx(Ot,{className:"h-3 w-3"})}):null]}),k.jsxs("div",{className:"flex flex-wrap items-center gap-1.5",children:[E.length>0?k.jsxs(k.Fragment,{children:[k.jsxs("button",{type:"button",onClick:()=>m("all"),className:Ke("px-2.5 py-1 rounded-full text-xs border transition-colors",_==="all"?"border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:["全部 ",j.length]}),E.slice(0,6).map(O=>{const ne=_===O.id;return k.jsxs("button",{type:"button",onClick:()=>m(ne?"all":O.id),className:Ke("inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs border transition-colors max-w-36",ne?"border-[var(--ink-primary)] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[k.jsx("i",{className:"h-2 w-2 rounded-full shrink-0",style:{backgroundColor:O.color}}),k.jsx("span",{className:"truncate",children:O.label})]},O.id)})]}):null,k.jsxs("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums pl-1",children:["共 ",he.length," 项"]})]})]}),k.jsx("div",{className:"v2-paper-card rounded-2xl divide-y divide-[var(--border-default)] overflow-hidden",children:he.length===0?k.jsx("div",{className:"px-5 py-10 text-center text-xs text-[var(--ink-muted)]",children:"没有匹配当前筛选条件的概念，可清空搜索或切回「全部」。"}):he.map(O=>{const ne=O.id===c,Ce=Mi(O.mastery);return k.jsxs("button",{type:"button",onClick:()=>pe(O),className:Ke("w-full text-left px-5 py-3 flex items-center justify-between gap-3 transition-colors",ne?"bg-[var(--accent-soft)]":"hover:bg-[var(--bg-subtle)]"),children:[k.jsxs("div",{className:"min-w-0",children:[k.jsx("p",{className:"text-sm font-medium text-[var(--ink-primary)] truncate",children:O.canonical_label}),O.summary||O.description?k.jsx("p",{className:"mt-0.5 text-xs text-[var(--ink-secondary)] line-clamp-1",children:O.summary||O.description}):null]}),k.jsxs("div",{className:"flex items-center gap-2 shrink-0",children:[k.jsx(jt,{variant:Ce.badgeVariant,children:Ce.retrievabilityPct!=null?`${Ce.badgeLabel} ${Ce.retrievabilityPct}%`:Ce.badgeLabel}),k.jsxs("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums",children:[O.mention_count??0," 次提及"]})]})]},O.id)})})]}):k.jsx(_f,{ref:v,data:t,dark:l==="dark",domainFilter:_,edgeKindFilter:f,egoDepth:y,timelapseVisibleIds:Ye,timelapseHighlightId:x?de?.id??null:null,query:G,selectedId:c,pathNodeIds:Z?.nodeIds??[],pathEdgeIds:Z?.edgeIds??[],onSelect:pe,onCommunitiesChange:I,onConceptCommunityMapChange:B,onFallbackList:()=>z("list")}),j.length>0&&S==="canvas"?k.jsxs("aside",{"aria-label":"星图图例与搜索",className:"absolute top-3.5 right-3.5 z-10 w-64 sm:w-72 v2-glass-bar rounded-2xl text-[var(--ink-primary)] overflow-hidden",style:{maxWidth:"calc(100vw - 1.75rem)"},children:[k.jsxs("div",{className:"px-3.5 py-2.5 flex items-center justify-between border-b border-[var(--border-default)]",children:[k.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"星图概览"}),k.jsxs("div",{className:"flex items-center gap-0.5",children:[k.jsx(Ze,{label:"刷新领域聚类",side:"bottom",children:k.jsx("button",{type:"button","aria-label":"刷新领域聚类",disabled:ue,onClick:()=>{Ge()},className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:k.jsx(Xn,{className:Ke("h-3.5 w-3.5",ue&&"animate-spin")})})}),k.jsx(Ze,{label:"重新加载",side:"bottom",children:k.jsx("button",{type:"button","aria-label":"重新加载星图",disabled:o,onClick:()=>{s()},className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:k.jsx(cs,{className:Ke("h-3.5 w-3.5",o&&"animate-spin")})})}),k.jsx(Ze,{label:M?"折叠图例":"展开图例",side:"bottom",children:k.jsx("button",{type:"button","aria-label":M?"折叠图例":"展开图例",onClick:()=>P(O=>!O),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:M?k.jsx(hs,{className:"h-3.5 w-3.5"}):k.jsx(fs,{className:"h-3.5 w-3.5"})})})]})]}),M?k.jsxs("div",{className:"p-3.5 space-y-3 text-xs",children:[k.jsxs("p",{className:"text-xs leading-relaxed text-[var(--ink-secondary)] tabular-nums",children:["共 ",k.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:j.length})," 颗概念星辰、"," ",k.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:W.length})," 条脉络连线与"," ",k.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:E.length})," 片星域。"]}),k.jsxs("div",{className:"pt-2.5 border-t border-[var(--border-default)] space-y-2",children:[k.jsx("p",{className:"text-xs font-medium text-[var(--ink-muted)]",children:"星域与状态图例"}),k.jsxs("div",{className:"flex items-start gap-2",children:[k.jsx("span",{"aria-hidden":"true",className:"mt-1 inline-block h-3 w-3 rotate-45 border-2 border-[var(--ink-primary)] bg-transparent shrink-0"}),k.jsxs("div",{className:"leading-snug space-y-1",children:[k.jsx("p",{className:"font-medium text-[var(--ink-primary)]",children:"知识概念节点"}),k.jsx("p",{className:"text-xs text-[var(--ink-muted)]",children:"矿石色：领域 / 社区 · 大小：关联与提及"}),k.jsxs("div",{className:"flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-xs text-[var(--ink-secondary)]",children:[k.jsxs("span",{className:"inline-flex items-center gap-1",children:[k.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border-2 border-[var(--warn)] inline-block"}),"待深挖"]}),k.jsxs("span",{className:"inline-flex items-center gap-1",children:[k.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border-2 border-[var(--ok)] inline-block"}),"已稳固"]}),k.jsxs("span",{className:"inline-flex items-center gap-1",children:[k.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border border-[var(--border-strong)] inline-block"}),"仅收录"]})]})]})]}),E.length>0?k.jsxs("div",{className:"flex flex-wrap gap-1 pt-0.5 max-h-24 overflow-y-auto",children:[k.jsxs("button",{type:"button",onClick:()=>m("all"),className:Ke("px-2 py-0.5 rounded-full text-xs border transition-colors",_==="all"?"border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:["全部 ",j.length]}),E.slice(0,8).map(O=>{const ne=_===O.id;return k.jsxs("button",{type:"button",onClick:()=>m(ne?"all":O.id),className:Ke("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors max-w-36",ne?"border-[var(--ink-primary)] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[k.jsx("i",{className:"h-2 w-2 rounded-full shrink-0",style:{backgroundColor:O.color}}),k.jsx("span",{className:"truncate",children:O.label}),k.jsx("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums",children:O.count})]},O.id)})]}):null]}),k.jsxs("div",{className:"pt-2.5 border-t border-[var(--border-default)] space-y-1.5",children:[k.jsxs("div",{className:"flex items-center justify-between",children:[k.jsx("p",{className:"text-xs font-medium text-[var(--ink-muted)]",children:"关系边筛选"}),f!=="all"?k.jsx("button",{type:"button",onClick:()=>b("all"),className:"text-xs text-[var(--accent)] hover:underline",children:"显示全部"}):null]}),k.jsxs("button",{type:"button","aria-pressed":f==="directed",onClick:()=>b(O=>O==="directed"?"all":"directed"),className:Ke("w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",f==="directed"?"bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[k.jsxs("svg",{width:"26",height:"10",viewBox:"0 0 26 10",className:"shrink-0","aria-hidden":"true",children:[k.jsx("line",{x1:"1",y1:"5",x2:"19",y2:"5",stroke:Ln.directed,strokeWidth:"1.8"}),k.jsx("polygon",{points:"18,2 25,5 18,8",fill:Ln.directed})]}),k.jsx("span",{children:"A 指向 B（前置 / 因果 / 支撑）"})]}),k.jsxs("button",{type:"button","aria-pressed":f==="undirected",onClick:()=>b(O=>O==="undirected"?"all":"undirected"),className:Ke("w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",f==="undirected"?"bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[k.jsx("svg",{width:"26",height:"10",viewBox:"0 0 26 10",className:"shrink-0","aria-hidden":"true",children:k.jsx("line",{x1:"1",y1:"5",x2:"24",y2:"5",stroke:Ln.undirected,strokeWidth:"1.8"})}),k.jsx("span",{children:"A 与 B 关联 / 跨篇共现"})]})]}),k.jsxs("div",{className:"pt-2 border-t border-[var(--border-default)] space-y-1.5",children:[k.jsxs("label",{className:"relative block",children:[k.jsx(ca,{className:"h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"}),k.jsx("input",{value:G,onChange:O=>D(O.target.value),placeholder:"搜索概念…","aria-label":"搜索星图概念",className:"w-full h-8 pl-8 pr-7 rounded-lg bg-[var(--bg-app)] border border-[var(--border-strong)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"}),G?k.jsx("button",{type:"button","aria-label":"清空搜索",onClick:()=>D(""),className:"absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",children:k.jsx(Ot,{className:"h-3 w-3"})}):null]}),me.length>0?k.jsx("ul",{className:"rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] divide-y divide-[var(--border-default)] max-h-36 overflow-y-auto",children:me.map(O=>k.jsx("li",{children:k.jsxs("button",{type:"button",onClick:()=>{pe(O),D("")},className:"w-full text-left px-2.5 py-1.5 text-xs text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2",children:[k.jsx("span",{className:"truncate",children:O.canonical_label}),k.jsx("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums shrink-0",children:O.mention_count??0})]})},O.id))}):null]})]}):null]}):null,x&&S==="canvas"&&fe.length>0?k.jsx("div",{className:"absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-full max-w-md sm:max-w-lg px-3 pointer-events-none",children:k.jsxs("div",{className:"pointer-events-auto v2-glass-bar rounded-2xl px-4 py-3 space-y-2.5 shadow-lg v2-spotlight-enter",children:[de?k.jsxs("div",{"aria-live":"polite",className:"flex items-center justify-between gap-3 border-b border-[var(--border-default)] pb-2",children:[k.jsxs("div",{className:"min-w-0 flex items-center gap-2",children:[k.jsx(Xn,{className:Ke("h-3.5 w-3.5 shrink-0",w&&"v2-star-twinkle"),style:{color:Se?.color??"var(--warm)"}}),k.jsxs("div",{className:"min-w-0 flex items-center gap-1.5",children:[k.jsx("span",{className:"text-xs font-medium text-[var(--warm)] shrink-0",children:we>=fe.length&&!w?"星图已点亮":"刚刚点亮"}),k.jsx("span",{className:"text-xs text-[var(--ink-muted)] shrink-0","aria-hidden":"true",children:"·"}),k.jsx(Ze,{label:`定位并查看「${de.canonical_label}」`,side:"top",children:k.jsxs("button",{type:"button",onClick:()=>{T(!1),A(!1),pe(de)},className:"reader-serif text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] truncate transition-colors",children:["「",de.canonical_label,"」"]})}),Se?k.jsxs("span",{className:"hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] shrink-0 max-w-32",children:[k.jsx("i",{className:"h-1.5 w-1.5 rotate-45 shrink-0",style:{backgroundColor:Se.color}}),k.jsx("span",{className:"truncate",children:Se.label})]}):null]})]}),k.jsxs("span",{className:"text-xs font-medium text-[var(--ink-secondary)] tabular-nums shrink-0",children:[we," / ",fe.length," 颗星辰"]})]}):null,k.jsxs("div",{className:"flex items-center gap-2.5",children:[k.jsx("button",{type:"button","aria-label":w?"暂停回放":"继续回放",onClick:()=>{!w&&we>=fe.length&&R(1),A(O=>!O)},className:"h-7 w-7 inline-flex items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shrink-0",children:w?k.jsx(pa,{className:"h-3.5 w-3.5"}):k.jsx(ma,{className:"h-3.5 w-3.5"})}),k.jsx("input",{type:"range","aria-label":"星图生长时间轴",min:1,max:fe.length,value:we,onChange:O=>{A(!1),R(Number(O.target.value))},className:"flex-1 accent-[var(--accent)] cursor-pointer"}),k.jsx(Ze,{label:"重新播放",side:"top",children:k.jsx("button",{type:"button","aria-label":"重新播放",onClick:()=>{R(1),A(!0)},className:"v2-pressable p-1.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:k.jsx(gs,{className:"h-3.5 w-3.5"})})}),k.jsx(Ze,{label:"退出回放",side:"top",children:k.jsx("button",{type:"button","aria-label":"退出回放",onClick:()=>{T(!1),A(!1)},className:"v2-pressable p-1.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:k.jsx(Ot,{className:"h-3.5 w-3.5"})})})]})]})}):null,j.length>0&&S==="canvas"?k.jsxs("div",{className:"absolute bottom-4 right-4 z-10 v2-glass-bar flex items-center gap-0.5 p-1 rounded-full",children:[k.jsx(Ze,{label:"缩小星图",side:"top",children:k.jsx(tt,{size:"icon",variant:"ghost","aria-label":"缩小星图",onClick:()=>v.current?.zoomOut(),className:"h-7 w-7",children:k.jsx(vs,{className:"h-3.5 w-3.5"})})}),k.jsx(Ze,{label:"放大星图",side:"top",children:k.jsx(tt,{size:"icon",variant:"ghost","aria-label":"放大星图",onClick:()=>v.current?.zoomIn(),className:"h-7 w-7",children:k.jsx(da,{className:"h-3.5 w-3.5"})})}),k.jsx(Ze,{label:"适配视野",side:"top",children:k.jsx(tt,{size:"icon",variant:"ghost","aria-label":"适配视野",onClick:()=>v.current?.fit(),className:"h-7 w-7",children:k.jsx(Ss,{className:"h-3.5 w-3.5"})})})]}):null]}),U&&ce?k.jsxs("aside",{"aria-label":"概念详情","data-side":"right","data-state":"open",className:"v2-sheet-content w-80 shrink-0 border-l border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col overflow-hidden",children:[k.jsxs("div",{className:"h-11 px-4 flex items-center justify-between border-b border-[var(--border-default)] shrink-0",children:[k.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"概念详情"}),k.jsx(Ze,{label:"关闭概念详情",side:"left",children:k.jsx("button",{type:"button","aria-label":"关闭概念详情",onClick:()=>pe(null),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:k.jsx(Ot,{className:"h-4 w-4"})})})]}),k.jsxs("div",{className:"flex-1 overflow-y-auto p-4 space-y-4",children:[k.jsxs("div",{className:"space-y-2",children:[k.jsx("h3",{className:"reader-serif text-lg font-semibold text-[var(--ink-primary)] leading-snug",children:U.canonical_label}),k.jsxs("div",{className:"flex flex-wrap items-center gap-1.5",children:[ee?k.jsxs(jt,{variant:"neutral",children:[k.jsx("i",{className:"h-1.5 w-1.5 rotate-45 inline-block shrink-0",style:{backgroundColor:ee.color}}),k.jsx("span",{className:"truncate max-w-36",children:ee.label})]}):null,k.jsx(jt,{variant:ce.badgeVariant,children:ce.badgeLabel}),k.jsxs(jt,{variant:"neutral",className:"tabular-nums",children:["提及 ",U.mention_count??0," 次"]})]})]}),k.jsxs("section",{"aria-label":"概念深挖与伴读入口",className:"v2-section-group p-3.5 space-y-3",children:[k.jsxs("div",{className:"flex items-center justify-between gap-2",children:[k.jsx("span",{className:"text-xs font-medium text-[var(--ink-secondary)]",children:"关联度与研读入口"}),k.jsxs("span",{className:"text-xs font-semibold tabular-nums text-[var(--ink-primary)]",children:["出现 ",U.mention_count??0," 次"]})]}),k.jsx("p",{className:"text-xs text-[var(--ink-muted)] leading-relaxed",children:"在个人资料库中追问该概念的来龙去脉，或直接跳转下方来源白板核对原文证据。"}),k.jsxs("div",{className:"space-y-2",children:[k.jsxs(Ut,{to:`/ask?question=${encodeURIComponent(`请结合我的全部资料，系统梳理「${U.canonical_label}」的定义、核心机制、关联概念与原文依据。`)}`,className:"v2-pressable w-full h-9 px-3.5 rounded-full inline-flex items-center justify-center gap-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors",children:[k.jsx(Xn,{className:"h-3.5 w-3.5"}),k.jsx("span",{children:"AI 伴读深挖此概念"}),k.jsx(ps,{className:"h-3.5 w-3.5"})]}),h&&h.mentions.length>0?k.jsxs(Ut,{to:ha({graph:h.mentions[0].graph_id,focus:h.mentions[0].node_id}),className:"v2-pressable w-full h-8 px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-medium border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:[k.jsx(la,{className:"h-3.5 w-3.5 text-[var(--accent)]"}),k.jsx("span",{children:"在白板中定位此概念"})]}):null]})]}),S==="canvas"?k.jsxs("div",{className:"flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1.5",children:[k.jsx("span",{className:"pl-1.5 text-xs text-[var(--ink-secondary)]",children:"星团聚焦范围"}),k.jsx(va,{value:String(y),onValueChange:O=>p(Number(O)),ariaLabel:"星团聚焦范围",items:[{value:"1",label:"1 跳邻域"},{value:"2",label:"2 跳邻域"}]})]}):null,U.summary||U.description?k.jsx("p",{className:"text-sm text-[var(--ink-secondary)] leading-relaxed",children:U.summary||U.description}):null,g?k.jsxs("div",{className:"py-4 flex items-center gap-2 text-xs text-[var(--ink-muted)]",children:[k.jsx(Vn,{className:"h-3.5 w-3.5 animate-spin"}),"加载出处与关联…"]}):h?k.jsxs(k.Fragment,{children:[h.mentions.length>0?k.jsxs("div",{className:"space-y-2",children:[k.jsxs("p",{className:"text-xs font-medium text-[var(--ink-muted)] tabular-nums",children:["来源出处（",h.mentions.length,"）"]}),k.jsx("ul",{className:"space-y-1.5",children:h.mentions.map(O=>k.jsx("li",{children:k.jsxs(Ut,{to:ha({graph:O.graph_id,focus:O.node_id}),className:"v2-paper-card block p-2.5 rounded-xl hover:bg-[var(--bg-subtle)] transition-colors",children:[k.jsxs("div",{className:"flex items-center justify-between gap-2 text-xs font-medium text-[var(--ink-primary)]",children:[k.jsx("span",{className:"truncate",children:O.graph_title}),k.jsx(Es,{className:"h-3 w-3 text-[var(--ink-muted)] shrink-0"})]}),O.note?k.jsx("p",{className:"mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2",children:O.note}):null]})},`${O.graph_id}-${O.node_id}`))})]}):null,h.links.length>0?k.jsxs("div",{className:"space-y-2",children:[k.jsxs("p",{className:"text-xs font-medium text-[var(--ink-muted)] tabular-nums",children:["相连概念（",h.links.length,"）"]}),k.jsx("div",{className:"space-y-1.5",children:h.links.slice(0,12).map(O=>{const ne=O.from_concept===U.id?O.to_concept:O.from_concept,Ce=j.find(Bt=>Bt.id===ne);return Ce?k.jsxs("button",{type:"button",onClick:()=>pe(Ce),className:"v2-paper-card v2-pressable w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] text-xs flex items-center justify-between gap-2",children:[k.jsx("span",{className:"truncate font-medium text-[var(--ink-primary)]",children:Ce.canonical_label}),k.jsx(jt,{variant:"brand",children:Wi(O.relation_type)})]},O.id):null})})]}):null]}):null]})]}):null]})]})})}export{Wf as default};
