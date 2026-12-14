import{c as Kn,aV as Qr,r as re,aY as Bt,aT as to,j as L,H as Es,aZ as ws,n as As,u as or,a_ as Rs,D as Ds,B as rt,as as sr,X as en,L as lr,I as Ta,g as ur,ay as Cs,q as ks,x as Tt,S as tn,P as Sa,t as Ea,d as Ve,R as Ls,a$ as Ps,a2 as Is,y as Fs,K as Ns,b0 as Gs,A as zs,aw as wa,e as Aa}from"./index-CuKSFltU.js";import{B as nn}from"./Badge-BkWqy1gE.js";import{G as Ms}from"./EmptyIllustrations-Dm4str9w.js";import{P as Ws,a as Bs,b as Os}from"./Popover-B9JBuc5N.js";import{C as Ra}from"./Select-Jny9zsQf.js";import{A as Da}from"./Tabs-Bw4rkQYb.js";import{T as Us,S as Qe}from"./Tooltip-DJKm9aB7.js";import{m as Sn}from"./motion-De9ozIhB.js";import{L as js}from"./list-B3_XCeZe.js";import{M as Hs}from"./maximize-2-DVyVhmKD.js";import{E as $s}from"./external-link-Bs1t9m2P.js";import"./index-DDuF-3r2.js";import"./index-BxsW0hSZ.js";import"./index-DKY4JvL9.js";import"./index-DAZfb7_k.js";import"./index-Dgs5RxPk.js";import"./check-Bl33dxhv.js";const no={name:"crosshair",size:24,node:[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["line",{x1:"22",x2:"18",y1:"12",y2:"12",key:"l9bcsi"}],["line",{x1:"6",x2:"2",y1:"12",y2:"12",key:"13hhkx"}],["line",{x1:"12",x2:"12",y1:"6",y2:"2",key:"10w3f3"}],["line",{x1:"12",x2:"12",y1:"22",y2:"18",key:"15g9kq"}]]};no.node;const Vs=Kn(no);const ro={name:"pause",size:24,node:[["rect",{x:"14",y:"3",width:"5",height:"18",rx:"1",key:"kaeet6"}],["rect",{x:"5",y:"3",width:"5",height:"18",rx:"1",key:"1wsw3u"}]]};ro.node;const Ca=Kn(ro);const ao={name:"play",size:24,node:[["path",{d:"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",key:"10ikf1"}]]};ao.node;const ka=Kn(ao);const io={name:"route",size:24,node:[["path",{d:"M9 5h8.5a1 1 0 010 7h-11a1 1 0 000 7H15",key:"1r1aam"}],["circle",{cx:"18",cy:"19",r:"3",key:"1xt0gg"}],["circle",{cx:"6",cy:"5",r:"3",key:"151irh"}]]};io.node;const qs=Kn(io);var En={exports:{}},La;function Xs(){if(La)return En.exports;La=1;var r=typeof Reflect=="object"?Reflect:null,n=r&&typeof r.apply=="function"?r.apply:function(_,T,w){return Function.prototype.apply.call(_,T,w)},t;r&&typeof r.ownKeys=="function"?t=r.ownKeys:Object.getOwnPropertySymbols?t=function(_){return Object.getOwnPropertyNames(_).concat(Object.getOwnPropertySymbols(_))}:t=function(_){return Object.getOwnPropertyNames(_)};function e(p){console&&console.warn&&console.warn(p)}var a=Number.isNaN||function(_){return _!==_};function i(){i.init.call(this)}En.exports=i,En.exports.once=f,i.EventEmitter=i,i.prototype._events=void 0,i.prototype._eventsCount=0,i.prototype._maxListeners=void 0;var s=10;function o(p){if(typeof p!="function")throw new TypeError('The "listener" argument must be of type Function. Received type '+typeof p)}Object.defineProperty(i,"defaultMaxListeners",{enumerable:!0,get:function(){return s},set:function(p){if(typeof p!="number"||p<0||a(p))throw new RangeError('The value of "defaultMaxListeners" is out of range. It must be a non-negative number. Received '+p+".");s=p}}),i.init=function(){(this._events===void 0||this._events===Object.getPrototypeOf(this)._events)&&(this._events=Object.create(null),this._eventsCount=0),this._maxListeners=this._maxListeners||void 0},i.prototype.setMaxListeners=function(_){if(typeof _!="number"||_<0||a(_))throw new RangeError('The value of "n" is out of range. It must be a non-negative number. Received '+_+".");return this._maxListeners=_,this};function l(p){return p._maxListeners===void 0?i.defaultMaxListeners:p._maxListeners}i.prototype.getMaxListeners=function(){return l(this)},i.prototype.emit=function(_){for(var T=[],w=1;w<arguments.length;w++)T.push(arguments[w]);var E=_==="error",D=this._events;if(D!==void 0)E=E&&D.error===void 0;else if(!E)return!1;if(E){var R;if(T.length>0&&(R=T[0]),R instanceof Error)throw R;var G=new Error("Unhandled error."+(R?" ("+R.message+")":""));throw G.context=R,G}var C=D[_];if(C===void 0)return!1;if(typeof C=="function")n(C,this,T);else for(var S=C.length,F=v(C,S),w=0;w<S;++w)n(F[w],this,T);return!0};function u(p,_,T,w){var E,D,R;if(o(T),D=p._events,D===void 0?(D=p._events=Object.create(null),p._eventsCount=0):(D.newListener!==void 0&&(p.emit("newListener",_,T.listener?T.listener:T),D=p._events),R=D[_]),R===void 0)R=D[_]=T,++p._eventsCount;else if(typeof R=="function"?R=D[_]=w?[T,R]:[R,T]:w?R.unshift(T):R.push(T),E=l(p),E>0&&R.length>E&&!R.warned){R.warned=!0;var G=new Error("Possible EventEmitter memory leak detected. "+R.length+" "+String(_)+" listeners added. Use emitter.setMaxListeners() to increase limit");G.name="MaxListenersExceededWarning",G.emitter=p,G.type=_,G.count=R.length,e(G)}return p}i.prototype.addListener=function(_,T){return u(this,_,T,!1)},i.prototype.on=i.prototype.addListener,i.prototype.prependListener=function(_,T){return u(this,_,T,!0)};function d(){if(!this.fired)return this.target.removeListener(this.type,this.wrapFn),this.fired=!0,arguments.length===0?this.listener.call(this.target):this.listener.apply(this.target,arguments)}function c(p,_,T){var w={fired:!1,wrapFn:void 0,target:p,type:_,listener:T},E=d.bind(w);return E.listener=T,w.wrapFn=E,E}i.prototype.once=function(_,T){return o(T),this.on(_,c(this,_,T)),this},i.prototype.prependOnceListener=function(_,T){return o(T),this.prependListener(_,c(this,_,T)),this},i.prototype.removeListener=function(_,T){var w,E,D,R,G;if(o(T),E=this._events,E===void 0)return this;if(w=E[_],w===void 0)return this;if(w===T||w.listener===T)--this._eventsCount===0?this._events=Object.create(null):(delete E[_],E.removeListener&&this.emit("removeListener",_,w.listener||T));else if(typeof w!="function"){for(D=-1,R=w.length-1;R>=0;R--)if(w[R]===T||w[R].listener===T){G=w[R].listener,D=R;break}if(D<0)return this;D===0?w.shift():b(w,D),w.length===1&&(E[_]=w[0]),E.removeListener!==void 0&&this.emit("removeListener",_,G||T)}return this},i.prototype.off=i.prototype.removeListener,i.prototype.removeAllListeners=function(_){var T,w,E;if(w=this._events,w===void 0)return this;if(w.removeListener===void 0)return arguments.length===0?(this._events=Object.create(null),this._eventsCount=0):w[_]!==void 0&&(--this._eventsCount===0?this._events=Object.create(null):delete w[_]),this;if(arguments.length===0){var D=Object.keys(w),R;for(E=0;E<D.length;++E)R=D[E],R!=="removeListener"&&this.removeAllListeners(R);return this.removeAllListeners("removeListener"),this._events=Object.create(null),this._eventsCount=0,this}if(T=w[_],typeof T=="function")this.removeListener(_,T);else if(T!==void 0)for(E=T.length-1;E>=0;E--)this.removeListener(_,T[E]);return this};function h(p,_,T){var w=p._events;if(w===void 0)return[];var E=w[_];return E===void 0?[]:typeof E=="function"?T?[E.listener||E]:[E]:T?m(E):v(E,E.length)}i.prototype.listeners=function(_){return h(this,_,!0)},i.prototype.rawListeners=function(_){return h(this,_,!1)},i.listenerCount=function(p,_){return typeof p.listenerCount=="function"?p.listenerCount(_):g.call(p,_)},i.prototype.listenerCount=g;function g(p){var _=this._events;if(_!==void 0){var T=_[p];if(typeof T=="function")return 1;if(T!==void 0)return T.length}return 0}i.prototype.eventNames=function(){return this._eventsCount>0?t(this._events):[]};function v(p,_){for(var T=new Array(_),w=0;w<_;++w)T[w]=p[w];return T}function b(p,_){for(;_+1<p.length;_++)p[_]=p[_+1];p.pop()}function m(p){for(var _=new Array(p.length),T=0;T<_.length;++T)_[T]=p[T].listener||p[T];return _}function f(p,_){return new Promise(function(T,w){function E(R){p.removeListener(_,D),w(R)}function D(){typeof p.removeListener=="function"&&p.removeListener("error",E),T([].slice.call(arguments))}y(p,_,D,{once:!0}),_!=="error"&&x(p,E,{once:!0})})}function x(p,_,T){typeof p.on=="function"&&y(p,"error",_,T)}function y(p,_,T,w){if(typeof p.on=="function")w.once?p.once(_,T):p.on(_,T);else if(typeof p.addEventListener=="function")p.addEventListener(_,function E(D){w.once&&p.removeEventListener(_,E),T(D)});else throw new TypeError('The "emitter" argument must be of type EventEmitter. Received type '+typeof p)}return En.exports}var Jr=Xs();function Ys(){const r=arguments[0];for(let n=1,t=arguments.length;n<t;n++)if(arguments[n])for(const e in arguments[n])r[e]=arguments[n][e];return r}let Le=Ys;typeof Object.assign=="function"&&(Le=Object.assign);function Ye(r,n,t,e){const a=r._nodes.get(n);let i=null;return a&&(e==="mixed"?i=a.out&&a.out[t]||a.undirected&&a.undirected[t]:e==="directed"?i=a.out&&a.out[t]:i=a.undirected&&a.undirected[t]),i}function Ge(r){return typeof r=="object"&&r!==null}function oo(r){let n;for(n in r)return!1;return!0}function qe(r,n,t){Object.defineProperty(r,n,{enumerable:!1,configurable:!1,writable:!0,value:t})}function Je(r,n,t){const e={enumerable:!0,configurable:!0};typeof t=="function"?e.get=t:(e.value=t,e.writable=!1),Object.defineProperty(r,n,e)}function Pa(r){return!(!Ge(r)||r.attributes&&!Array.isArray(r.attributes))}function Ks(){let r=Math.floor(Math.random()*256)&255;return()=>r++}function lt(){const r=arguments;let n=null,t=-1;return{[Symbol.iterator](){return this},next(){let e=null;do{if(n===null){if(t++,t>=r.length)return{done:!0};n=r[t][Symbol.iterator]()}if(e=n.next(),e.done){n=null;continue}break}while(!0);return e}}}function qt(){return{[Symbol.iterator](){return this},next(){return{done:!0}}}}class ea extends Error{constructor(n){super(),this.name="GraphError",this.message=n}}class Q extends ea{constructor(n){super(n),this.name="InvalidArgumentsGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,Q.prototype.constructor)}}class Y extends ea{constructor(n){super(n),this.name="NotFoundGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,Y.prototype.constructor)}}class ue extends ea{constructor(n){super(n),this.name="UsageGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,ue.prototype.constructor)}}function so(r,n){this.key=r,this.attributes=n,this.clear()}so.prototype.clear=function(){this.inDegree=0,this.outDegree=0,this.undirectedDegree=0,this.undirectedLoops=0,this.directedLoops=0,this.in={},this.out={},this.undirected={}};function lo(r,n){this.key=r,this.attributes=n,this.clear()}lo.prototype.clear=function(){this.inDegree=0,this.outDegree=0,this.directedLoops=0,this.in={},this.out={}};function uo(r,n){this.key=r,this.attributes=n,this.clear()}uo.prototype.clear=function(){this.undirectedDegree=0,this.undirectedLoops=0,this.undirected={}};function Xt(r,n,t,e,a){this.key=n,this.attributes=a,this.undirected=r,this.source=t,this.target=e}Xt.prototype.attach=function(){let r="out",n="in";this.undirected&&(r=n="undirected");const t=this.source.key,e=this.target.key;this.source[r][e]=this,!(this.undirected&&t===e)&&(this.target[n][t]=this)};Xt.prototype.attachMulti=function(){let r="out",n="in";const t=this.source.key,e=this.target.key;this.undirected&&(r=n="undirected");const a=this.source[r],i=a[e];if(typeof i>"u"){a[e]=this,this.undirected&&t===e||(this.target[n][t]=this);return}i.previous=this,this.next=i,a[e]=this,this.target[n][t]=this};Xt.prototype.detach=function(){const r=this.source.key,n=this.target.key;let t="out",e="in";this.undirected&&(t=e="undirected"),delete this.source[t][n],delete this.target[e][r]};Xt.prototype.detachMulti=function(){const r=this.source.key,n=this.target.key;let t="out",e="in";this.undirected&&(t=e="undirected"),this.previous===void 0?this.next===void 0?(delete this.source[t][n],delete this.target[e][r]):(this.next.previous=void 0,this.source[t][n]=this.next,this.target[e][r]=this.next):(this.previous.next=this.next,this.next!==void 0&&(this.next.previous=this.previous))};const co=0,ho=1,Zs=2,fo=3;function ut(r,n,t,e,a,i,s){let o,l,u,d;if(e=""+e,t===co){if(o=r._nodes.get(e),!o)throw new Y(`Graph.${n}: could not find the "${e}" node in the graph.`);u=a,d=i}else if(t===fo){if(a=""+a,l=r._edges.get(a),!l)throw new Y(`Graph.${n}: could not find the "${a}" edge in the graph.`);const c=l.source.key,h=l.target.key;if(e===c)o=l.target;else if(e===h)o=l.source;else throw new Y(`Graph.${n}: the "${e}" node is not attached to the "${a}" edge (${c}, ${h}).`);u=i,d=s}else{if(l=r._edges.get(e),!l)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`);t===ho?o=l.source:o=l.target,u=a,d=i}return[o,u,d]}function Qs(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=ut(this,n,t,e,a,i);return s.attributes[o]}}function Js(r,n,t){r.prototype[n]=function(e,a){const[i]=ut(this,n,t,e,a);return i.attributes}}function el(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=ut(this,n,t,e,a,i);return s.attributes.hasOwnProperty(o)}}function tl(r,n,t){r.prototype[n]=function(e,a,i,s){const[o,l,u]=ut(this,n,t,e,a,i,s);return o.attributes[l]=u,this.emit("nodeAttributesUpdated",{key:o.key,type:"set",attributes:o.attributes,name:l}),this}}function nl(r,n,t){r.prototype[n]=function(e,a,i,s){const[o,l,u]=ut(this,n,t,e,a,i,s);if(typeof u!="function")throw new Q(`Graph.${n}: updater should be a function.`);const d=o.attributes,c=u(d[l]);return d[l]=c,this.emit("nodeAttributesUpdated",{key:o.key,type:"set",attributes:o.attributes,name:l}),this}}function rl(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=ut(this,n,t,e,a,i);return delete s.attributes[o],this.emit("nodeAttributesUpdated",{key:s.key,type:"remove",attributes:s.attributes,name:o}),this}}function al(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=ut(this,n,t,e,a,i);if(!Ge(o))throw new Q(`Graph.${n}: provided attributes are not a plain object.`);return s.attributes=o,this.emit("nodeAttributesUpdated",{key:s.key,type:"replace",attributes:s.attributes}),this}}function il(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=ut(this,n,t,e,a,i);if(!Ge(o))throw new Q(`Graph.${n}: provided attributes are not a plain object.`);return Le(s.attributes,o),this.emit("nodeAttributesUpdated",{key:s.key,type:"merge",attributes:s.attributes,data:o}),this}}function ol(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=ut(this,n,t,e,a,i);if(typeof o!="function")throw new Q(`Graph.${n}: provided updater is not a function.`);return s.attributes=o(s.attributes),this.emit("nodeAttributesUpdated",{key:s.key,type:"update",attributes:s.attributes}),this}}const sl=[{name:r=>`get${r}Attribute`,attacher:Qs},{name:r=>`get${r}Attributes`,attacher:Js},{name:r=>`has${r}Attribute`,attacher:el},{name:r=>`set${r}Attribute`,attacher:tl},{name:r=>`update${r}Attribute`,attacher:nl},{name:r=>`remove${r}Attribute`,attacher:rl},{name:r=>`replace${r}Attributes`,attacher:al},{name:r=>`merge${r}Attributes`,attacher:il},{name:r=>`update${r}Attributes`,attacher:ol}];function ll(r){sl.forEach(function({name:n,attacher:t}){t(r,n("Node"),co),t(r,n("Source"),ho),t(r,n("Target"),Zs),t(r,n("Opposite"),fo)})}function ul(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Ye(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return i.attributes[a]}}function dl(r,n,t){r.prototype[n]=function(e){let a;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>1){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const i=""+e,s=""+arguments[1];if(a=Ye(this,i,s,t),!a)throw new Y(`Graph.${n}: could not find an edge for the given path ("${i}" - "${s}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,a=this._edges.get(e),!a)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return a.attributes}}function cl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Ye(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return i.attributes.hasOwnProperty(a)}}function hl(r,n,t){r.prototype[n]=function(e,a,i){let s;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>3){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const o=""+e,l=""+a;if(a=arguments[2],i=arguments[3],s=Ye(this,o,l,t),!s)throw new Y(`Graph.${n}: could not find an edge for the given path ("${o}" - "${l}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,s=this._edges.get(e),!s)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return s.attributes[a]=i,this.emit("edgeAttributesUpdated",{key:s.key,type:"set",attributes:s.attributes,name:a}),this}}function fl(r,n,t){r.prototype[n]=function(e,a,i){let s;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>3){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const o=""+e,l=""+a;if(a=arguments[2],i=arguments[3],s=Ye(this,o,l,t),!s)throw new Y(`Graph.${n}: could not find an edge for the given path ("${o}" - "${l}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,s=this._edges.get(e),!s)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(typeof i!="function")throw new Q(`Graph.${n}: updater should be a function.`);return s.attributes[a]=i(s.attributes[a]),this.emit("edgeAttributesUpdated",{key:s.key,type:"set",attributes:s.attributes,name:a}),this}}function gl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Ye(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return delete i.attributes[a],this.emit("edgeAttributesUpdated",{key:i.key,type:"remove",attributes:i.attributes,name:a}),this}}function vl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Ye(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(!Ge(a))throw new Q(`Graph.${n}: provided attributes are not a plain object.`);return i.attributes=a,this.emit("edgeAttributesUpdated",{key:i.key,type:"replace",attributes:i.attributes}),this}}function pl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Ye(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(!Ge(a))throw new Q(`Graph.${n}: provided attributes are not a plain object.`);return Le(i.attributes,a),this.emit("edgeAttributesUpdated",{key:i.key,type:"merge",attributes:i.attributes,data:a}),this}}function ml(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ue(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ue(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Ye(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ue(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(typeof a!="function")throw new Q(`Graph.${n}: provided updater is not a function.`);return i.attributes=a(i.attributes),this.emit("edgeAttributesUpdated",{key:i.key,type:"update",attributes:i.attributes}),this}}const bl=[{name:r=>`get${r}Attribute`,attacher:ul},{name:r=>`get${r}Attributes`,attacher:dl},{name:r=>`has${r}Attribute`,attacher:cl},{name:r=>`set${r}Attribute`,attacher:hl},{name:r=>`update${r}Attribute`,attacher:fl},{name:r=>`remove${r}Attribute`,attacher:gl},{name:r=>`replace${r}Attributes`,attacher:vl},{name:r=>`merge${r}Attributes`,attacher:pl},{name:r=>`update${r}Attributes`,attacher:ml}];function yl(r){bl.forEach(function({name:n,attacher:t}){t(r,n("Edge"),"mixed"),t(r,n("DirectedEdge"),"directed"),t(r,n("UndirectedEdge"),"undirected")})}const xl=[{name:"edges",type:"mixed"},{name:"inEdges",type:"directed",direction:"in"},{name:"outEdges",type:"directed",direction:"out"},{name:"inboundEdges",type:"mixed",direction:"in"},{name:"outboundEdges",type:"mixed",direction:"out"},{name:"directedEdges",type:"directed"},{name:"undirectedEdges",type:"undirected"}];function _l(r,n,t,e){let a=!1;for(const i in n){if(i===e)continue;const s=n[i];if(a=t(s.key,s.attributes,s.source.key,s.target.key,s.source.attributes,s.target.attributes,s.undirected),r&&a)return s.key}}function Tl(r,n,t,e){let a,i,s,o=!1;for(const l in n)if(l!==e){a=n[l];do{if(i=a.source,s=a.target,o=t(a.key,a.attributes,i.key,s.key,i.attributes,s.attributes,a.undirected),r&&o)return a.key;a=a.next}while(a!==void 0)}}function dr(r,n){const t=Object.keys(r),e=t.length;let a,i=0;return{[Symbol.iterator](){return this},next(){do if(a)a=a.next;else{if(i>=e)return{done:!0};const s=t[i++];if(s===n){a=void 0;continue}a=r[s]}while(!a);return{done:!1,value:{edge:a.key,attributes:a.attributes,source:a.source.key,target:a.target.key,sourceAttributes:a.source.attributes,targetAttributes:a.target.attributes,undirected:a.undirected}}}}}function Sl(r,n,t,e){const a=n[t];if(!a)return;const i=a.source,s=a.target;if(e(a.key,a.attributes,i.key,s.key,i.attributes,s.attributes,a.undirected)&&r)return a.key}function El(r,n,t,e){let a=n[t];if(!a)return;let i=!1;do{if(i=e(a.key,a.attributes,a.source.key,a.target.key,a.source.attributes,a.target.attributes,a.undirected),r&&i)return a.key;a=a.next}while(a!==void 0)}function cr(r,n){let t=r[n];if(t.next!==void 0)return{[Symbol.iterator](){return this},next(){if(!t)return{done:!0};const a={edge:t.key,attributes:t.attributes,source:t.source.key,target:t.target.key,sourceAttributes:t.source.attributes,targetAttributes:t.target.attributes,undirected:t.undirected};return t=t.next,{done:!1,value:a}}};let e=!1;return{[Symbol.iterator](){return this},next(){return e===!0?{done:!0}:(e=!0,{done:!1,value:{edge:t.key,attributes:t.attributes,source:t.source.key,target:t.target.key,sourceAttributes:t.source.attributes,targetAttributes:t.target.attributes,undirected:t.undirected}})}}}function wl(r,n){if(r.size===0)return[];if(n==="mixed"||n===r.type)return Array.from(r._edges.keys());const t=n==="undirected"?r.undirectedSize:r.directedSize,e=new Array(t),a=n==="undirected",i=r._edges.values();let s=0,o,l;for(;o=i.next(),o.done!==!0;)l=o.value,l.undirected===a&&(e[s++]=l.key);return e}function go(r,n,t,e){if(n.size===0)return;const a=t!=="mixed"&&t!==n.type,i=t==="undirected";let s,o,l=!1;const u=n._edges.values();for(;s=u.next(),s.done!==!0;){if(o=s.value,a&&o.undirected!==i)continue;const{key:d,attributes:c,source:h,target:g}=o;if(l=e(d,c,h.key,g.key,h.attributes,g.attributes,o.undirected),r&&l)return d}}function Al(r,n){if(r.size===0)return qt();const t=n!=="mixed"&&n!==r.type,e=n==="undirected",a=r._edges.values();return{[Symbol.iterator](){return this},next(){let i,s;for(;;){if(i=a.next(),i.done)return i;if(s=i.value,!(t&&s.undirected!==e))break}return{value:{edge:s.key,attributes:s.attributes,source:s.source.key,target:s.target.key,sourceAttributes:s.source.attributes,targetAttributes:s.target.attributes,undirected:s.undirected},done:!1}}}}function ta(r,n,t,e,a,i){const s=n?Tl:_l;let o;if(t!=="undirected"&&(e!=="out"&&(o=s(r,a.in,i),r&&o)||e!=="in"&&(o=s(r,a.out,i,e?void 0:a.key),r&&o))||t!=="directed"&&(o=s(r,a.undirected,i),r&&o))return o}function Rl(r,n,t,e){const a=[];return ta(!1,r,n,t,e,function(i){a.push(i)}),a}function Dl(r,n,t){let e=qt();return r!=="undirected"&&(n!=="out"&&typeof t.in<"u"&&(e=lt(e,dr(t.in))),n!=="in"&&typeof t.out<"u"&&(e=lt(e,dr(t.out,n?void 0:t.key)))),r!=="directed"&&typeof t.undirected<"u"&&(e=lt(e,dr(t.undirected))),e}function na(r,n,t,e,a,i,s){const o=t?El:Sl;let l;if(n!=="undirected"&&(typeof a.in<"u"&&e!=="out"&&(l=o(r,a.in,i,s),r&&l)||typeof a.out<"u"&&e!=="in"&&(e||a.key!==i)&&(l=o(r,a.out,i,s),r&&l))||n!=="directed"&&typeof a.undirected<"u"&&(l=o(r,a.undirected,i,s),r&&l))return l}function Cl(r,n,t,e,a){const i=[];return na(!1,r,n,t,e,a,function(s){i.push(s)}),i}function kl(r,n,t,e){let a=qt();return r!=="undirected"&&(typeof t.in<"u"&&n!=="out"&&e in t.in&&(a=lt(a,cr(t.in,e))),typeof t.out<"u"&&n!=="in"&&e in t.out&&(n||t.key!==e)&&(a=lt(a,cr(t.out,e)))),r!=="directed"&&typeof t.undirected<"u"&&e in t.undirected&&(a=lt(a,cr(t.undirected,e))),a}function Ll(r,n){const{name:t,type:e,direction:a}=n;r.prototype[t]=function(i,s){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return[];if(!arguments.length)return wl(this,e);if(arguments.length===1){i=""+i;const o=this._nodes.get(i);if(typeof o>"u")throw new Y(`Graph.${t}: could not find the "${i}" node in the graph.`);return Rl(this.multi,e==="mixed"?this.type:e,a,o)}if(arguments.length===2){i=""+i,s=""+s;const o=this._nodes.get(i);if(!o)throw new Y(`Graph.${t}:  could not find the "${i}" source node in the graph.`);if(!this._nodes.has(s))throw new Y(`Graph.${t}:  could not find the "${s}" target node in the graph.`);return Cl(e,this.multi,a,o,s)}throw new Q(`Graph.${t}: too many arguments (expecting 0, 1 or 2 and got ${arguments.length}).`)}}function Pl(r,n){const{name:t,type:e,direction:a}=n,i="forEach"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(u,d,c){if(!(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)){if(arguments.length===1)return c=u,go(!1,this,e,c);if(arguments.length===2){u=""+u,c=d;const h=this._nodes.get(u);if(typeof h>"u")throw new Y(`Graph.${i}: could not find the "${u}" node in the graph.`);return ta(!1,this.multi,e==="mixed"?this.type:e,a,h,c)}if(arguments.length===3){u=""+u,d=""+d;const h=this._nodes.get(u);if(!h)throw new Y(`Graph.${i}:  could not find the "${u}" source node in the graph.`);if(!this._nodes.has(d))throw new Y(`Graph.${i}:  could not find the "${d}" target node in the graph.`);return na(!1,e,this.multi,a,h,d,c)}throw new Q(`Graph.${i}: too many arguments (expecting 1, 2 or 3 and got ${arguments.length}).`)}};const s="map"+t[0].toUpperCase()+t.slice(1);r.prototype[s]=function(){const u=Array.prototype.slice.call(arguments),d=u.pop();let c;if(u.length===0){let h=0;e!=="directed"&&(h+=this.undirectedSize),e!=="undirected"&&(h+=this.directedSize),c=new Array(h);let g=0;u.push((v,b,m,f,x,y,p)=>{c[g++]=d(v,b,m,f,x,y,p)})}else c=[],u.push((h,g,v,b,m,f,x)=>{c.push(d(h,g,v,b,m,f,x))});return this[i].apply(this,u),c};const o="filter"+t[0].toUpperCase()+t.slice(1);r.prototype[o]=function(){const u=Array.prototype.slice.call(arguments),d=u.pop(),c=[];return u.push((h,g,v,b,m,f,x)=>{d(h,g,v,b,m,f,x)&&c.push(h)}),this[i].apply(this,u),c};const l="reduce"+t[0].toUpperCase()+t.slice(1);r.prototype[l]=function(){let u=Array.prototype.slice.call(arguments);if(u.length<2||u.length>4)throw new Q(`Graph.${l}: invalid number of arguments (expecting 2, 3 or 4 and got ${u.length}).`);if(typeof u[u.length-1]=="function"&&typeof u[u.length-2]!="function")throw new Q(`Graph.${l}: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.`);let d,c;u.length===2?(d=u[0],c=u[1],u=[]):u.length===3?(d=u[1],c=u[2],u=[u[0]]):u.length===4&&(d=u[2],c=u[3],u=[u[0],u[1]]);let h=c;return u.push((g,v,b,m,f,x,y)=>{h=d(h,g,v,b,m,f,x,y)}),this[i].apply(this,u),h}}function Il(r,n){const{name:t,type:e,direction:a}=n,i="find"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(l,u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return!1;if(arguments.length===1)return d=l,go(!0,this,e,d);if(arguments.length===2){l=""+l,d=u;const c=this._nodes.get(l);if(typeof c>"u")throw new Y(`Graph.${i}: could not find the "${l}" node in the graph.`);return ta(!0,this.multi,e==="mixed"?this.type:e,a,c,d)}if(arguments.length===3){l=""+l,u=""+u;const c=this._nodes.get(l);if(!c)throw new Y(`Graph.${i}:  could not find the "${l}" source node in the graph.`);if(!this._nodes.has(u))throw new Y(`Graph.${i}:  could not find the "${u}" target node in the graph.`);return na(!0,e,this.multi,a,c,u,d)}throw new Q(`Graph.${i}: too many arguments (expecting 1, 2 or 3 and got ${arguments.length}).`)};const s="some"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[s]=function(){const l=Array.prototype.slice.call(arguments),u=l.pop();return l.push((c,h,g,v,b,m,f)=>u(c,h,g,v,b,m,f)),!!this[i].apply(this,l)};const o="every"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[o]=function(){const l=Array.prototype.slice.call(arguments),u=l.pop();return l.push((c,h,g,v,b,m,f)=>!u(c,h,g,v,b,m,f)),!this[i].apply(this,l)}}function Fl(r,n){const{name:t,type:e,direction:a}=n,i=t.slice(0,-1)+"Entries";r.prototype[i]=function(s,o){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return qt();if(!arguments.length)return Al(this,e);if(arguments.length===1){s=""+s;const l=this._nodes.get(s);if(!l)throw new Y(`Graph.${i}: could not find the "${s}" node in the graph.`);return Dl(e,a,l)}if(arguments.length===2){s=""+s,o=""+o;const l=this._nodes.get(s);if(!l)throw new Y(`Graph.${i}:  could not find the "${s}" source node in the graph.`);if(!this._nodes.has(o))throw new Y(`Graph.${i}:  could not find the "${o}" target node in the graph.`);return kl(e,a,l,o)}throw new Q(`Graph.${i}: too many arguments (expecting 0, 1 or 2 and got ${arguments.length}).`)}}function Nl(r){xl.forEach(n=>{Ll(r,n),Pl(r,n),Il(r,n),Fl(r,n)})}const Gl=[{name:"neighbors",type:"mixed"},{name:"inNeighbors",type:"directed",direction:"in"},{name:"outNeighbors",type:"directed",direction:"out"},{name:"inboundNeighbors",type:"mixed",direction:"in"},{name:"outboundNeighbors",type:"mixed",direction:"out"},{name:"directedNeighbors",type:"directed"},{name:"undirectedNeighbors",type:"undirected"}];function Zn(){this.A=null,this.B=null}Zn.prototype.wrap=function(r){this.A===null?this.A=r:this.B===null&&(this.B=r)};Zn.prototype.has=function(r){return this.A!==null&&r in this.A||this.B!==null&&r in this.B};function rn(r,n,t,e,a){for(const i in e){const s=e[i],o=s.source,l=s.target,u=o===t?l:o;if(n&&n.has(u.key))continue;const d=a(u.key,u.attributes);if(r&&d)return u.key}}function ra(r,n,t,e,a){if(n!=="mixed"){if(n==="undirected")return rn(r,null,e,e.undirected,a);if(typeof t=="string")return rn(r,null,e,e[t],a)}const i=new Zn;let s;if(n!=="undirected"){if(t!=="out"){if(s=rn(r,null,e,e.in,a),r&&s)return s;i.wrap(e.in)}if(t!=="in"){if(s=rn(r,i,e,e.out,a),r&&s)return s;i.wrap(e.out)}}if(n!=="directed"&&(s=rn(r,i,e,e.undirected,a),r&&s))return s}function zl(r,n,t){if(r!=="mixed"){if(r==="undirected")return Object.keys(t.undirected);if(typeof n=="string")return Object.keys(t[n])}const e=[];return ra(!1,r,n,t,function(a){e.push(a)}),e}function an(r,n,t){const e=Object.keys(t),a=e.length;let i=0;return{[Symbol.iterator](){return this},next(){let s=null;do{if(i>=a)return r&&r.wrap(t),{done:!0};const o=t[e[i++]],l=o.source,u=o.target;if(s=l===n?u:l,r&&r.has(s.key)){s=null;continue}}while(s===null);return{done:!1,value:{neighbor:s.key,attributes:s.attributes}}}}}function Ml(r,n,t){if(r!=="mixed"){if(r==="undirected")return an(null,t,t.undirected);if(typeof n=="string")return an(null,t,t[n])}let e=qt();const a=new Zn;return r!=="undirected"&&(n!=="out"&&(e=lt(e,an(a,t,t.in))),n!=="in"&&(e=lt(e,an(a,t,t.out)))),r!=="directed"&&(e=lt(e,an(a,t,t.undirected))),e}function Wl(r,n){const{name:t,type:e,direction:a}=n;r.prototype[t]=function(i){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return[];i=""+i;const s=this._nodes.get(i);if(typeof s>"u")throw new Y(`Graph.${t}: could not find the "${i}" node in the graph.`);return zl(e==="mixed"?this.type:e,a,s)}}function Bl(r,n){const{name:t,type:e,direction:a}=n,i="forEach"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return;u=""+u;const c=this._nodes.get(u);if(typeof c>"u")throw new Y(`Graph.${i}: could not find the "${u}" node in the graph.`);ra(!1,e==="mixed"?this.type:e,a,c,d)};const s="map"+t[0].toUpperCase()+t.slice(1);r.prototype[s]=function(u,d){const c=[];return this[i](u,(h,g)=>{c.push(d(h,g))}),c};const o="filter"+t[0].toUpperCase()+t.slice(1);r.prototype[o]=function(u,d){const c=[];return this[i](u,(h,g)=>{d(h,g)&&c.push(h)}),c};const l="reduce"+t[0].toUpperCase()+t.slice(1);r.prototype[l]=function(u,d,c){if(arguments.length<3)throw new Q(`Graph.${l}: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.`);let h=c;return this[i](u,(g,v)=>{h=d(h,g,v)}),h}}function Ol(r,n){const{name:t,type:e,direction:a}=n,i=t[0].toUpperCase()+t.slice(1,-1),s="find"+i;r.prototype[s]=function(u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return;u=""+u;const c=this._nodes.get(u);if(typeof c>"u")throw new Y(`Graph.${s}: could not find the "${u}" node in the graph.`);return ra(!0,e==="mixed"?this.type:e,a,c,d)};const o="some"+i;r.prototype[o]=function(u,d){return!!this[s](u,d)};const l="every"+i;r.prototype[l]=function(u,d){return!this[s](u,(h,g)=>!d(h,g))}}function Ul(r,n){const{name:t,type:e,direction:a}=n,i=t.slice(0,-1)+"Entries";r.prototype[i]=function(s){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return qt();s=""+s;const o=this._nodes.get(s);if(typeof o>"u")throw new Y(`Graph.${i}: could not find the "${s}" node in the graph.`);return Ml(e==="mixed"?this.type:e,a,o)}}function jl(r){Gl.forEach(n=>{Wl(r,n),Bl(r,n),Ol(r,n),Ul(r,n)})}function wn(r,n,t,e,a){const i=e._nodes.values(),s=e.type;let o,l,u,d,c,h;for(;o=i.next(),o.done!==!0;){let g=!1;if(l=o.value,s!=="undirected"){d=l.out;for(u in d){c=d[u];do h=c.target,g=!0,a(l.key,h.key,l.attributes,h.attributes,c.key,c.attributes,c.undirected),c=c.next;while(c)}}if(s!=="directed"){d=l.undirected;for(u in d)if(!(n&&l.key>u)){c=d[u];do h=c.target,h.key!==u&&(h=c.source),g=!0,a(l.key,h.key,l.attributes,h.attributes,c.key,c.attributes,c.undirected),c=c.next;while(c)}}t&&!g&&a(l.key,null,l.attributes,null,null,null,null)}}function Hl(r,n){const t={key:r};return oo(n.attributes)||(t.attributes=Le({},n.attributes)),t}function $l(r,n,t){const e={key:n,source:t.source.key,target:t.target.key};return oo(t.attributes)||(e.attributes=Le({},t.attributes)),r==="mixed"&&t.undirected&&(e.undirected=!0),e}function Vl(r){if(!Ge(r))throw new Q('Graph.import: invalid serialized node. A serialized node should be a plain object with at least a "key" property.');if(!("key"in r))throw new Q("Graph.import: serialized node is missing its key.");if("attributes"in r&&(!Ge(r.attributes)||r.attributes===null))throw new Q("Graph.import: invalid attributes. Attributes should be a plain object, null or omitted.")}function ql(r){if(!Ge(r))throw new Q('Graph.import: invalid serialized edge. A serialized edge should be a plain object with at least a "source" & "target" property.');if(!("source"in r))throw new Q("Graph.import: serialized edge is missing its source.");if(!("target"in r))throw new Q("Graph.import: serialized edge is missing its target.");if("attributes"in r&&(!Ge(r.attributes)||r.attributes===null))throw new Q("Graph.import: invalid attributes. Attributes should be a plain object, null or omitted.");if("undirected"in r&&typeof r.undirected!="boolean")throw new Q("Graph.import: invalid undirectedness information. Undirected should be boolean or omitted.")}const Xl=Ks(),Yl=new Set(["directed","undirected","mixed"]),Ia=new Set(["domain","_events","_eventsCount","_maxListeners"]),Kl=[{name:r=>`${r}Edge`,generateKey:!0},{name:r=>`${r}DirectedEdge`,generateKey:!0,type:"directed"},{name:r=>`${r}UndirectedEdge`,generateKey:!0,type:"undirected"},{name:r=>`${r}EdgeWithKey`},{name:r=>`${r}DirectedEdgeWithKey`,type:"directed"},{name:r=>`${r}UndirectedEdgeWithKey`,type:"undirected"}],Zl={allowSelfLoops:!0,multi:!1,type:"mixed"};function Ql(r,n,t){if(t&&!Ge(t))throw new Q(`Graph.addNode: invalid attributes. Expecting an object but got "${t}"`);if(n=""+n,t=t||{},r._nodes.has(n))throw new ue(`Graph.addNode: the "${n}" node already exist in the graph.`);const e=new r.NodeDataClass(n,t);return r._nodes.set(n,e),r.emit("nodeAdded",{key:n,attributes:t}),e}function Fa(r,n,t){const e=new r.NodeDataClass(n,t);return r._nodes.set(n,e),r.emit("nodeAdded",{key:n,attributes:t}),e}function vo(r,n,t,e,a,i,s,o){if(!e&&r.type==="undirected")throw new ue(`Graph.${n}: you cannot add a directed edge to an undirected graph. Use the #.addEdge or #.addUndirectedEdge instead.`);if(e&&r.type==="directed")throw new ue(`Graph.${n}: you cannot add an undirected edge to a directed graph. Use the #.addEdge or #.addDirectedEdge instead.`);if(o&&!Ge(o))throw new Q(`Graph.${n}: invalid attributes. Expecting an object but got "${o}"`);if(i=""+i,s=""+s,o=o||{},!r.allowSelfLoops&&i===s)throw new ue(`Graph.${n}: source & target are the same ("${i}"), thus creating a loop explicitly forbidden by this graph 'allowSelfLoops' option set to false.`);const l=r._nodes.get(i),u=r._nodes.get(s);if(!l)throw new Y(`Graph.${n}: source node "${i}" not found.`);if(!u)throw new Y(`Graph.${n}: target node "${s}" not found.`);const d={key:null,undirected:e,source:i,target:s,attributes:o};if(t)a=r._edgeKeyGenerator();else if(a=""+a,r._edges.has(a))throw new ue(`Graph.${n}: the "${a}" edge already exists in the graph.`);if(!r.multi&&(e?typeof l.undirected[s]<"u":typeof l.out[s]<"u"))throw new ue(`Graph.${n}: an edge linking "${i}" to "${s}" already exists. If you really want to add multiple edges linking those nodes, you should create a multi graph by using the 'multi' option.`);const c=new Xt(e,a,l,u,o);r._edges.set(a,c);const h=i===s;return e?(l.undirectedDegree++,u.undirectedDegree++,h&&(l.undirectedLoops++,r._undirectedSelfLoopCount++)):(l.outDegree++,u.inDegree++,h&&(l.directedLoops++,r._directedSelfLoopCount++)),r.multi?c.attachMulti():c.attach(),e?r._undirectedSize++:r._directedSize++,d.key=a,r.emit("edgeAdded",d),a}function Jl(r,n,t,e,a,i,s,o,l){if(!e&&r.type==="undirected")throw new ue(`Graph.${n}: you cannot merge/update a directed edge to an undirected graph. Use the #.mergeEdge/#.updateEdge or #.addUndirectedEdge instead.`);if(e&&r.type==="directed")throw new ue(`Graph.${n}: you cannot merge/update an undirected edge to a directed graph. Use the #.mergeEdge/#.updateEdge or #.addDirectedEdge instead.`);if(o){if(l){if(typeof o!="function")throw new Q(`Graph.${n}: invalid updater function. Expecting a function but got "${o}"`)}else if(!Ge(o))throw new Q(`Graph.${n}: invalid attributes. Expecting an object but got "${o}"`)}i=""+i,s=""+s;let u;if(l&&(u=o,o=void 0),!r.allowSelfLoops&&i===s)throw new ue(`Graph.${n}: source & target are the same ("${i}"), thus creating a loop explicitly forbidden by this graph 'allowSelfLoops' option set to false.`);let d=r._nodes.get(i),c=r._nodes.get(s),h,g;if(!t&&(h=r._edges.get(a),h)){if((h.source.key!==i||h.target.key!==s)&&(!e||h.source.key!==s||h.target.key!==i))throw new ue(`Graph.${n}: inconsistency detected when attempting to merge the "${a}" edge with "${i}" source & "${s}" target vs. ("${h.source.key}", "${h.target.key}").`);g=h}if(!g&&!r.multi&&d&&(g=e?d.undirected[s]:d.out[s]),g){const x=[g.key,!1,!1,!1];if(l?!u:!o)return x;if(l){const y=g.attributes;g.attributes=u(y),r.emit("edgeAttributesUpdated",{type:"replace",key:g.key,attributes:g.attributes})}else Le(g.attributes,o),r.emit("edgeAttributesUpdated",{type:"merge",key:g.key,attributes:g.attributes,data:o});return x}o=o||{},l&&u&&(o=u(o));const v={key:null,undirected:e,source:i,target:s,attributes:o};if(t)a=r._edgeKeyGenerator();else if(a=""+a,r._edges.has(a))throw new ue(`Graph.${n}: the "${a}" edge already exists in the graph.`);let b=!1,m=!1;d||(d=Fa(r,i,{}),b=!0,i===s&&(c=d,m=!0)),c||(c=Fa(r,s,{}),m=!0),h=new Xt(e,a,d,c,o),r._edges.set(a,h);const f=i===s;return e?(d.undirectedDegree++,c.undirectedDegree++,f&&(d.undirectedLoops++,r._undirectedSelfLoopCount++)):(d.outDegree++,c.inDegree++,f&&(d.directedLoops++,r._directedSelfLoopCount++)),r.multi?h.attachMulti():h.attach(),e?r._undirectedSize++:r._directedSize++,v.key=a,r.emit("edgeAdded",v),[a,!0,b,m]}function Ft(r,n){r._edges.delete(n.key);const{source:t,target:e,attributes:a}=n,i=n.undirected,s=t===e;i?(t.undirectedDegree--,e.undirectedDegree--,s&&(t.undirectedLoops--,r._undirectedSelfLoopCount--)):(t.outDegree--,e.inDegree--,s&&(t.directedLoops--,r._directedSelfLoopCount--)),r.multi?n.detachMulti():n.detach(),i?r._undirectedSize--:r._directedSize--,r.emit("edgeDropped",{key:n.key,attributes:a,source:t.key,target:e.key,undirected:i})}class Te extends Jr.EventEmitter{constructor(n){if(super(),n=Le({},Zl,n),typeof n.multi!="boolean")throw new Q(`Graph.constructor: invalid 'multi' option. Expecting a boolean but got "${n.multi}".`);if(!Yl.has(n.type))throw new Q(`Graph.constructor: invalid 'type' option. Should be one of "mixed", "directed" or "undirected" but got "${n.type}".`);if(typeof n.allowSelfLoops!="boolean")throw new Q(`Graph.constructor: invalid 'allowSelfLoops' option. Expecting a boolean but got "${n.allowSelfLoops}".`);const t=n.type==="mixed"?so:n.type==="directed"?lo:uo;qe(this,"NodeDataClass",t);const e="geid_"+Xl()+"_";let a=0;const i=()=>{let s;do s=e+a++;while(this._edges.has(s));return s};qe(this,"_attributes",{}),qe(this,"_nodes",new Map),qe(this,"_edges",new Map),qe(this,"_directedSize",0),qe(this,"_undirectedSize",0),qe(this,"_directedSelfLoopCount",0),qe(this,"_undirectedSelfLoopCount",0),qe(this,"_edgeKeyGenerator",i),qe(this,"_options",n),Ia.forEach(s=>qe(this,s,this[s])),Je(this,"order",()=>this._nodes.size),Je(this,"size",()=>this._edges.size),Je(this,"directedSize",()=>this._directedSize),Je(this,"undirectedSize",()=>this._undirectedSize),Je(this,"selfLoopCount",()=>this._directedSelfLoopCount+this._undirectedSelfLoopCount),Je(this,"directedSelfLoopCount",()=>this._directedSelfLoopCount),Je(this,"undirectedSelfLoopCount",()=>this._undirectedSelfLoopCount),Je(this,"multi",this._options.multi),Je(this,"type",this._options.type),Je(this,"allowSelfLoops",this._options.allowSelfLoops),Je(this,"implementation",()=>"graphology")}_resetInstanceCounters(){this._directedSize=0,this._undirectedSize=0,this._directedSelfLoopCount=0,this._undirectedSelfLoopCount=0}hasNode(n){return this._nodes.has(""+n)}hasDirectedEdge(n,t){if(this.type==="undirected")return!1;if(arguments.length===1){const e=""+n,a=this._edges.get(e);return!!a&&!a.undirected}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?e.out.hasOwnProperty(t):!1}throw new Q(`Graph.hasDirectedEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}hasUndirectedEdge(n,t){if(this.type==="directed")return!1;if(arguments.length===1){const e=""+n,a=this._edges.get(e);return!!a&&a.undirected}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?e.undirected.hasOwnProperty(t):!1}throw new Q(`Graph.hasDirectedEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}hasEdge(n,t){if(arguments.length===1){const e=""+n;return this._edges.has(e)}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?typeof e.out<"u"&&e.out.hasOwnProperty(t)||typeof e.undirected<"u"&&e.undirected.hasOwnProperty(t):!1}throw new Q(`Graph.hasEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}directedEdge(n,t){if(this.type==="undirected")return;if(n=""+n,t=""+t,this.multi)throw new ue("Graph.directedEdge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.directedEdges instead.");const e=this._nodes.get(n);if(!e)throw new Y(`Graph.directedEdge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new Y(`Graph.directedEdge: could not find the "${t}" target node in the graph.`);const a=e.out&&e.out[t]||void 0;if(a)return a.key}undirectedEdge(n,t){if(this.type==="directed")return;if(n=""+n,t=""+t,this.multi)throw new ue("Graph.undirectedEdge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.undirectedEdges instead.");const e=this._nodes.get(n);if(!e)throw new Y(`Graph.undirectedEdge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new Y(`Graph.undirectedEdge: could not find the "${t}" target node in the graph.`);const a=e.undirected&&e.undirected[t]||void 0;if(a)return a.key}edge(n,t){if(this.multi)throw new ue("Graph.edge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.edges instead.");n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.edge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new Y(`Graph.edge: could not find the "${t}" target node in the graph.`);const a=e.out&&e.out[t]||e.undirected&&e.undirected[t]||void 0;if(a)return a.key}areDirectedNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areDirectedNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.in||t in e.out}areOutNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areOutNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.out}areInNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areInNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.in}areUndirectedNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areUndirectedNeighbors: could not find the "${n}" node in the graph.`);return this.type==="directed"?!1:t in e.undirected}areNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&(t in e.in||t in e.out)||this.type!=="directed"&&t in e.undirected}areInboundNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areInboundNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&t in e.in||this.type!=="directed"&&t in e.undirected}areOutboundNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areOutboundNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&t in e.out||this.type!=="directed"&&t in e.undirected}inDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.inDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree}outDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.outDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.outDegree}directedDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.directedDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree+t.outDegree}undirectedDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.undirectedDegree: could not find the "${n}" node in the graph.`);return this.type==="directed"?0:t.undirectedDegree}inboundDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.inboundDegree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.inDegree),e}outboundDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.outboundDegree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.outDegree),e}degree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.degree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.inDegree+t.outDegree),e}inDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.inDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree-t.directedLoops}outDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.outDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.outDegree-t.directedLoops}directedDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.directedDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree+t.outDegree-t.directedLoops*2}undirectedDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.undirectedDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="directed"?0:t.undirectedDegree-t.undirectedLoops*2}inboundDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.inboundDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.inDegree,a+=t.directedLoops),e-a}outboundDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.outboundDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.outDegree,a+=t.directedLoops),e-a}degreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.degreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.inDegree+t.outDegree,a+=t.directedLoops*2),e-a}source(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.source: could not find the "${n}" edge in the graph.`);return t.source.key}target(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.target: could not find the "${n}" edge in the graph.`);return t.target.key}extremities(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.extremities: could not find the "${n}" edge in the graph.`);return[t.source.key,t.target.key]}opposite(n,t){n=""+n,t=""+t;const e=this._edges.get(t);if(!e)throw new Y(`Graph.opposite: could not find the "${t}" edge in the graph.`);const a=e.source.key,i=e.target.key;if(n===a)return i;if(n===i)return a;throw new Y(`Graph.opposite: the "${n}" node is not attached to the "${t}" edge (${a}, ${i}).`)}hasExtremity(n,t){n=""+n,t=""+t;const e=this._edges.get(n);if(!e)throw new Y(`Graph.hasExtremity: could not find the "${n}" edge in the graph.`);return e.source.key===t||e.target.key===t}isUndirected(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.isUndirected: could not find the "${n}" edge in the graph.`);return t.undirected}isDirected(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.isDirected: could not find the "${n}" edge in the graph.`);return!t.undirected}isSelfLoop(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.isSelfLoop: could not find the "${n}" edge in the graph.`);return t.source===t.target}addNode(n,t){return Ql(this,n,t).key}mergeNode(n,t){if(t&&!Ge(t))throw new Q(`Graph.mergeNode: invalid attributes. Expecting an object but got "${t}"`);n=""+n,t=t||{};let e=this._nodes.get(n);return e?(t&&(Le(e.attributes,t),this.emit("nodeAttributesUpdated",{type:"merge",key:n,attributes:e.attributes,data:t})),[n,!1]):(e=new this.NodeDataClass(n,t),this._nodes.set(n,e),this.emit("nodeAdded",{key:n,attributes:t}),[n,!0])}updateNode(n,t){if(t&&typeof t!="function")throw new Q(`Graph.updateNode: invalid updater function. Expecting a function but got "${t}"`);n=""+n;let e=this._nodes.get(n);if(e){if(t){const i=e.attributes;e.attributes=t(i),this.emit("nodeAttributesUpdated",{type:"replace",key:n,attributes:e.attributes})}return[n,!1]}const a=t?t({}):{};return e=new this.NodeDataClass(n,a),this._nodes.set(n,e),this.emit("nodeAdded",{key:n,attributes:a}),[n,!0]}dropNode(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.dropNode: could not find the "${n}" node in the graph.`);let e;if(this.type!=="undirected"){for(const a in t.out){e=t.out[a];do Ft(this,e),e=e.next;while(e)}for(const a in t.in){e=t.in[a];do Ft(this,e),e=e.next;while(e)}}if(this.type!=="directed")for(const a in t.undirected){e=t.undirected[a];do Ft(this,e),e=e.next;while(e)}this._nodes.delete(n),this.emit("nodeDropped",{key:n,attributes:t.attributes})}dropEdge(n){let t;if(arguments.length>1){const e=""+arguments[0],a=""+arguments[1];if(t=Ye(this,e,a,this.type),!t)throw new Y(`Graph.dropEdge: could not find the "${e}" -> "${a}" edge in the graph.`)}else if(n=""+n,t=this._edges.get(n),!t)throw new Y(`Graph.dropEdge: could not find the "${n}" edge in the graph.`);return Ft(this,t),this}dropDirectedEdge(n,t){if(arguments.length<2)throw new ue("Graph.dropDirectedEdge: it does not make sense to try and drop a directed edge by key. What if the edge with this key is undirected? Use #.dropEdge for this purpose instead.");if(this.multi)throw new ue("Graph.dropDirectedEdge: cannot use a {source,target} combo when dropping an edge in a MultiGraph since we cannot infer the one you want to delete as there could be multiple ones.");n=""+n,t=""+t;const e=Ye(this,n,t,"directed");if(!e)throw new Y(`Graph.dropDirectedEdge: could not find a "${n}" -> "${t}" edge in the graph.`);return Ft(this,e),this}dropUndirectedEdge(n,t){if(arguments.length<2)throw new ue("Graph.dropUndirectedEdge: it does not make sense to drop a directed edge by key. What if the edge with this key is undirected? Use #.dropEdge for this purpose instead.");if(this.multi)throw new ue("Graph.dropUndirectedEdge: cannot use a {source,target} combo when dropping an edge in a MultiGraph since we cannot infer the one you want to delete as there could be multiple ones.");const e=Ye(this,n,t,"undirected");if(!e)throw new Y(`Graph.dropUndirectedEdge: could not find a "${n}" -> "${t}" edge in the graph.`);return Ft(this,e),this}clear(){this._edges.clear(),this._nodes.clear(),this._resetInstanceCounters(),this.emit("cleared")}clearEdges(){const n=this._nodes.values();let t;for(;t=n.next(),t.done!==!0;)t.value.clear();this._edges.clear(),this._resetInstanceCounters(),this.emit("edgesCleared")}getAttribute(n){return this._attributes[n]}getAttributes(){return this._attributes}hasAttribute(n){return this._attributes.hasOwnProperty(n)}setAttribute(n,t){return this._attributes[n]=t,this.emit("attributesUpdated",{type:"set",attributes:this._attributes,name:n}),this}updateAttribute(n,t){if(typeof t!="function")throw new Q("Graph.updateAttribute: updater should be a function.");const e=this._attributes[n];return this._attributes[n]=t(e),this.emit("attributesUpdated",{type:"set",attributes:this._attributes,name:n}),this}removeAttribute(n){return delete this._attributes[n],this.emit("attributesUpdated",{type:"remove",attributes:this._attributes,name:n}),this}replaceAttributes(n){if(!Ge(n))throw new Q("Graph.replaceAttributes: provided attributes are not a plain object.");return this._attributes=n,this.emit("attributesUpdated",{type:"replace",attributes:this._attributes}),this}mergeAttributes(n){if(!Ge(n))throw new Q("Graph.mergeAttributes: provided attributes are not a plain object.");return Le(this._attributes,n),this.emit("attributesUpdated",{type:"merge",attributes:this._attributes,data:n}),this}updateAttributes(n){if(typeof n!="function")throw new Q("Graph.updateAttributes: provided updater is not a function.");return this._attributes=n(this._attributes),this.emit("attributesUpdated",{type:"update",attributes:this._attributes}),this}updateEachNodeAttributes(n,t){if(typeof n!="function")throw new Q("Graph.updateEachNodeAttributes: expecting an updater function.");if(t&&!Pa(t))throw new Q("Graph.updateEachNodeAttributes: invalid hints. Expecting an object having the following shape: {attributes?: [string]}");const e=this._nodes.values();let a,i;for(;a=e.next(),a.done!==!0;)i=a.value,i.attributes=n(i.key,i.attributes);this.emit("eachNodeAttributesUpdated",{hints:t||null})}updateEachEdgeAttributes(n,t){if(typeof n!="function")throw new Q("Graph.updateEachEdgeAttributes: expecting an updater function.");if(t&&!Pa(t))throw new Q("Graph.updateEachEdgeAttributes: invalid hints. Expecting an object having the following shape: {attributes?: [string]}");const e=this._edges.values();let a,i,s,o;for(;a=e.next(),a.done!==!0;)i=a.value,s=i.source,o=i.target,i.attributes=n(i.key,i.attributes,s.key,o.key,s.attributes,o.attributes,i.undirected);this.emit("eachEdgeAttributesUpdated",{hints:t||null})}forEachAdjacencyEntry(n){if(typeof n!="function")throw new Q("Graph.forEachAdjacencyEntry: expecting a callback.");wn(!1,!1,!1,this,n)}forEachAdjacencyEntryWithOrphans(n){if(typeof n!="function")throw new Q("Graph.forEachAdjacencyEntryWithOrphans: expecting a callback.");wn(!1,!1,!0,this,n)}forEachAssymetricAdjacencyEntry(n){if(typeof n!="function")throw new Q("Graph.forEachAssymetricAdjacencyEntry: expecting a callback.");wn(!1,!0,!1,this,n)}forEachAssymetricAdjacencyEntryWithOrphans(n){if(typeof n!="function")throw new Q("Graph.forEachAssymetricAdjacencyEntryWithOrphans: expecting a callback.");wn(!1,!0,!0,this,n)}nodes(){return Array.from(this._nodes.keys())}forEachNode(n){if(typeof n!="function")throw new Q("Graph.forEachNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)a=e.value,n(a.key,a.attributes)}findNode(n){if(typeof n!="function")throw new Q("Graph.findNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,n(a.key,a.attributes))return a.key}mapNodes(n){if(typeof n!="function")throw new Q("Graph.mapNode: expecting a callback.");const t=this._nodes.values();let e,a;const i=new Array(this.order);let s=0;for(;e=t.next(),e.done!==!0;)a=e.value,i[s++]=n(a.key,a.attributes);return i}someNode(n){if(typeof n!="function")throw new Q("Graph.someNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,n(a.key,a.attributes))return!0;return!1}everyNode(n){if(typeof n!="function")throw new Q("Graph.everyNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,!n(a.key,a.attributes))return!1;return!0}filterNodes(n){if(typeof n!="function")throw new Q("Graph.filterNodes: expecting a callback.");const t=this._nodes.values();let e,a;const i=[];for(;e=t.next(),e.done!==!0;)a=e.value,n(a.key,a.attributes)&&i.push(a.key);return i}reduceNodes(n,t){if(typeof n!="function")throw new Q("Graph.reduceNodes: expecting a callback.");if(arguments.length<2)throw new Q("Graph.reduceNodes: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.");let e=t;const a=this._nodes.values();let i,s;for(;i=a.next(),i.done!==!0;)s=i.value,e=n(e,s.key,s.attributes);return e}nodeEntries(){const n=this._nodes.values();return{[Symbol.iterator](){return this},next(){const t=n.next();if(t.done)return t;const e=t.value;return{value:{node:e.key,attributes:e.attributes},done:!1}}}}export(){const n=new Array(this._nodes.size);let t=0;this._nodes.forEach((a,i)=>{n[t++]=Hl(i,a)});const e=new Array(this._edges.size);return t=0,this._edges.forEach((a,i)=>{e[t++]=$l(this.type,i,a)}),{options:{type:this.type,multi:this.multi,allowSelfLoops:this.allowSelfLoops},attributes:this.getAttributes(),nodes:n,edges:e}}import(n,t=!1){if(n instanceof Te)return n.forEachNode((l,u)=>{t?this.mergeNode(l,u):this.addNode(l,u)}),n.forEachEdge((l,u,d,c,h,g,v)=>{t?v?this.mergeUndirectedEdgeWithKey(l,d,c,u):this.mergeDirectedEdgeWithKey(l,d,c,u):v?this.addUndirectedEdgeWithKey(l,d,c,u):this.addDirectedEdgeWithKey(l,d,c,u)}),this;if(!Ge(n))throw new Q("Graph.import: invalid argument. Expecting a serialized graph or, alternatively, a Graph instance.");if(n.attributes){if(!Ge(n.attributes))throw new Q("Graph.import: invalid attributes. Expecting a plain object.");t?this.mergeAttributes(n.attributes):this.replaceAttributes(n.attributes)}let e,a,i,s,o;if(n.nodes){if(i=n.nodes,!Array.isArray(i))throw new Q("Graph.import: invalid nodes. Expecting an array.");for(e=0,a=i.length;e<a;e++){s=i[e],Vl(s);const{key:l,attributes:u}=s;t?this.mergeNode(l,u):this.addNode(l,u)}}if(n.edges){let l=!1;if(this.type==="undirected"&&(l=!0),i=n.edges,!Array.isArray(i))throw new Q("Graph.import: invalid edges. Expecting an array.");for(e=0,a=i.length;e<a;e++){o=i[e],ql(o);const{source:u,target:d,attributes:c,undirected:h=l}=o;let g;"key"in o?(g=t?h?this.mergeUndirectedEdgeWithKey:this.mergeDirectedEdgeWithKey:h?this.addUndirectedEdgeWithKey:this.addDirectedEdgeWithKey,g.call(this,o.key,u,d,c)):(g=t?h?this.mergeUndirectedEdge:this.mergeDirectedEdge:h?this.addUndirectedEdge:this.addDirectedEdge,g.call(this,u,d,c))}}return this}nullCopy(n){const t=new Te(Le({},this._options,n));return t.replaceAttributes(Le({},this.getAttributes())),t}emptyCopy(n){const t=this.nullCopy(n);return this._nodes.forEach((e,a)=>{const i=Le({},e.attributes);e=new t.NodeDataClass(a,i),t._nodes.set(a,e)}),t}copy(n){if(n=n||{},typeof n.type=="string"&&n.type!==this.type&&n.type!=="mixed")throw new ue(`Graph.copy: cannot create an incompatible copy from "${this.type}" type to "${n.type}" because this would mean losing information about the current graph.`);if(typeof n.multi=="boolean"&&n.multi!==this.multi&&n.multi!==!0)throw new ue("Graph.copy: cannot create an incompatible copy by downgrading a multi graph to a simple one because this would mean losing information about the current graph.");if(typeof n.allowSelfLoops=="boolean"&&n.allowSelfLoops!==this.allowSelfLoops&&n.allowSelfLoops!==!0)throw new ue("Graph.copy: cannot create an incompatible copy from a graph allowing self loops to one that does not because this would mean losing information about the current graph.");const t=this.emptyCopy(n),e=this._edges.values();let a,i;for(;a=e.next(),a.done!==!0;)i=a.value,vo(t,"copy",!1,i.undirected,i.key,i.source.key,i.target.key,Le({},i.attributes));return t}toJSON(){return this.export()}toString(){return"[object Graph]"}inspect(){const n={};this._nodes.forEach((i,s)=>{n[s]=i.attributes});const t={},e={};this._edges.forEach((i,s)=>{const o=i.undirected?"--":"->";let l="",u=i.source.key,d=i.target.key,c;i.undirected&&u>d&&(c=u,u=d,d=c);const h=`(${u})${o}(${d})`;s.startsWith("geid_")?this.multi&&(typeof e[h]>"u"?e[h]=0:e[h]++,l+=`${e[h]}. `):l+=`[${s}]: `,l+=h,t[l]=i.attributes});const a={};for(const i in this)this.hasOwnProperty(i)&&!Ia.has(i)&&typeof this[i]!="function"&&typeof i!="symbol"&&(a[i]=this[i]);return a.attributes=this._attributes,a.nodes=n,a.edges=t,qe(a,"constructor",this.constructor),a}}typeof Symbol<"u"&&(Te.prototype[Symbol.for("nodejs.util.inspect.custom")]=Te.prototype.inspect);Kl.forEach(r=>{["add","merge","update"].forEach(n=>{const t=r.name(n),e=n==="add"?vo:Jl;r.generateKey?Te.prototype[t]=function(a,i,s){return e(this,t,!0,(r.type||this.type)==="undirected",null,a,i,s,n==="update")}:Te.prototype[t]=function(a,i,s,o){return e(this,t,!1,(r.type||this.type)==="undirected",a,i,s,o,n==="update")}})});ll(Te);yl(Te);Nl(Te);jl(Te);class po extends Te{constructor(n){const t=Le({type:"directed"},n);if("multi"in t&&t.multi!==!1)throw new Q("DirectedGraph.from: inconsistent indication that the graph should be multi in given options!");if(t.type!=="directed")throw new Q('DirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class mo extends Te{constructor(n){const t=Le({type:"undirected"},n);if("multi"in t&&t.multi!==!1)throw new Q("UndirectedGraph.from: inconsistent indication that the graph should be multi in given options!");if(t.type!=="undirected")throw new Q('UndirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class bo extends Te{constructor(n){const t=Le({multi:!0},n);if("multi"in t&&t.multi!==!0)throw new Q("MultiGraph.from: inconsistent indication that the graph should be simple in given options!");super(t)}}class yo extends Te{constructor(n){const t=Le({type:"directed",multi:!0},n);if("multi"in t&&t.multi!==!0)throw new Q("MultiDirectedGraph.from: inconsistent indication that the graph should be simple in given options!");if(t.type!=="directed")throw new Q('MultiDirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class xo extends Te{constructor(n){const t=Le({type:"undirected",multi:!0},n);if("multi"in t&&t.multi!==!0)throw new Q("MultiUndirectedGraph.from: inconsistent indication that the graph should be simple in given options!");if(t.type!=="undirected")throw new Q('MultiUndirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}function Yt(r){r.from=function(n,t){const e=Le({},n.options,t),a=new r(e);return a.import(n),a}}Yt(Te);Yt(po);Yt(mo);Yt(bo);Yt(yo);Yt(xo);Te.Graph=Te;Te.DirectedGraph=po;Te.UndirectedGraph=mo;Te.MultiGraph=bo;Te.MultiDirectedGraph=yo;Te.MultiUndirectedGraph=xo;Te.InvalidArgumentsGraphError=Q;Te.NotFoundGraphError=Y;Te.UsageGraphError=ue;function Fr(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function aa(r,n){if(r){if(typeof r=="string")return Fr(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?Fr(r,n):void 0}}function eu(r){if(Array.isArray(r))return r}function tu(r,n){var t=r==null?null:typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(t!=null){var e,a,i,s,o=[],l=!0,u=!1;try{if(i=(t=t.call(r)).next,n===0){if(Object(t)!==t)return;l=!1}else for(;!(l=(e=i.call(t)).done)&&(o.push(e.value),o.length!==n);l=!0);}catch(d){u=!0,a=d}finally{try{if(!l&&t.return!=null&&(s=t.return(),Object(s)!==s))return}finally{if(u)throw a}}return o}}function nu(){throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Ee(r,n){return eu(r)||tu(r,n)||aa(r,n)||nu()}function $(r,n){var t=typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(!t){if(Array.isArray(r)||(t=aa(r))||n){t&&(r=t);var e=0,a=function(){};return{s:a,n:function(){return e>=r.length?{done:!0}:{done:!1,value:r[e++]}},e:function(l){throw l},f:a}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var i,s=!0,o=!1;return{s:function(){t=t.call(r)},n:function(){var l=t.next();return s=l.done,l},e:function(l){o=!0,i=l},f:function(){try{s||t.return==null||t.return()}finally{if(o)throw i}}}}function et(){return Float32Array.of(1,0,0,0,1,0,0,0,1)}function An(r,n,t){return r[0]=n,r[4]=typeof t=="number"?t:n,r}function Na(r,n){var t=Math.sin(n),e=Math.cos(n);return r[0]=e,r[1]=t,r[3]=-t,r[4]=e,r}function Ga(r,n,t){return r[6]=n,r[7]=t,r}function ht(r,n){var t=r[0],e=r[1],a=r[2],i=r[3],s=r[4],o=r[5],l=r[6],u=r[7],d=r[8],c=n[0],h=n[1],g=n[2],v=n[3],b=n[4],m=n[5],f=n[6],x=n[7],y=n[8];return r[0]=c*t+h*i+g*l,r[1]=c*e+h*s+g*u,r[2]=c*a+h*o+g*d,r[3]=v*t+b*i+m*l,r[4]=v*e+b*s+m*u,r[5]=v*a+b*o+m*d,r[6]=f*t+x*i+y*l,r[7]=f*e+x*s+y*u,r[8]=f*a+x*o+y*d,r}function _o(r,n){var t=Math.cos(n),e=Math.sin(n);return{x:t*r.x+e*r.y,y:-e*r.x+t*r.y}}function bn(r,n){var t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:1,e=r[0],a=r[1],i=r[3],s=r[4],o=r[6],l=r[7],u=n.x,d=n.y;return{x:u*e+d*i+o*t,y:u*a+d*s+l*t}}function ru(r,n){var t=r.height/r.width,e=n.height/n.width;return t<1&&e>1||t>1&&e<1?1:Math.min(Math.max(e,1/e),Math.max(1/t,t))}function At(r,n,t,e,a){var i=r.angle,s=r.ratio,o=r.x,l=r.y,u=n.width,d=n.height,c=et(),h=Math.min(u,d)-2*e,g=ru(n,t);return a?(ht(c,Ga(et(),o,l)),ht(c,An(et(),s)),ht(c,Na(et(),i)),ht(c,An(et(),u/h/2/g,d/h/2/g))):(ht(c,An(et(),2*(h/u)*g,2*(h/d)*g)),ht(c,Na(et(),-i)),ht(c,An(et(),1/s)),ht(c,Ga(et(),-o,-l))),c}function au(r,n,t){var e=bn(r,{x:Math.cos(n.angle),y:Math.sin(n.angle)},0),a=e.x,i=e.y;return 1/Math.sqrt(Math.pow(a,2)+Math.pow(i,2))/t.width}function To(r,n,t,e,a){var i=Math.floor(n/a*e),s=Math.floor(r.drawingBufferHeight/a-t/a*e);return[i,s]}var hn={black:"#000000",silver:"#C0C0C0",gray:"#808080",grey:"#808080",white:"#FFFFFF",maroon:"#800000",red:"#FF0000",purple:"#800080",fuchsia:"#FF00FF",green:"#008000",lime:"#00FF00",olive:"#808000",yellow:"#FFFF00",navy:"#000080",blue:"#0000FF",teal:"#008080",aqua:"#00FFFF",darkblue:"#00008B",mediumblue:"#0000CD",darkgreen:"#006400",darkcyan:"#008B8B",deepskyblue:"#00BFFF",darkturquoise:"#00CED1",mediumspringgreen:"#00FA9A",springgreen:"#00FF7F",cyan:"#00FFFF",midnightblue:"#191970",dodgerblue:"#1E90FF",lightseagreen:"#20B2AA",forestgreen:"#228B22",seagreen:"#2E8B57",darkslategray:"#2F4F4F",darkslategrey:"#2F4F4F",limegreen:"#32CD32",mediumseagreen:"#3CB371",turquoise:"#40E0D0",royalblue:"#4169E1",steelblue:"#4682B4",darkslateblue:"#483D8B",mediumturquoise:"#48D1CC",indigo:"#4B0082",darkolivegreen:"#556B2F",cadetblue:"#5F9EA0",cornflowerblue:"#6495ED",rebeccapurple:"#663399",mediumaquamarine:"#66CDAA",dimgray:"#696969",dimgrey:"#696969",slateblue:"#6A5ACD",olivedrab:"#6B8E23",slategray:"#708090",slategrey:"#708090",lightslategray:"#778899",lightslategrey:"#778899",mediumslateblue:"#7B68EE",lawngreen:"#7CFC00",chartreuse:"#7FFF00",aquamarine:"#7FFFD4",skyblue:"#87CEEB",lightskyblue:"#87CEFA",blueviolet:"#8A2BE2",darkred:"#8B0000",darkmagenta:"#8B008B",saddlebrown:"#8B4513",darkseagreen:"#8FBC8F",lightgreen:"#90EE90",mediumpurple:"#9370DB",darkviolet:"#9400D3",palegreen:"#98FB98",darkorchid:"#9932CC",yellowgreen:"#9ACD32",sienna:"#A0522D",brown:"#A52A2A",darkgray:"#A9A9A9",darkgrey:"#A9A9A9",lightblue:"#ADD8E6",greenyellow:"#ADFF2F",paleturquoise:"#AFEEEE",lightsteelblue:"#B0C4DE",powderblue:"#B0E0E6",firebrick:"#B22222",darkgoldenrod:"#B8860B",mediumorchid:"#BA55D3",rosybrown:"#BC8F8F",darkkhaki:"#BDB76B",mediumvioletred:"#C71585",indianred:"#CD5C5C",peru:"#CD853F",chocolate:"#D2691E",tan:"#D2B48C",lightgray:"#D3D3D3",lightgrey:"#D3D3D3",thistle:"#D8BFD8",orchid:"#DA70D6",goldenrod:"#DAA520",palevioletred:"#DB7093",crimson:"#DC143C",gainsboro:"#DCDCDC",plum:"#DDA0DD",burlywood:"#DEB887",lightcyan:"#E0FFFF",lavender:"#E6E6FA",darksalmon:"#E9967A",violet:"#EE82EE",palegoldenrod:"#EEE8AA",lightcoral:"#F08080",khaki:"#F0E68C",aliceblue:"#F0F8FF",honeydew:"#F0FFF0",azure:"#F0FFFF",sandybrown:"#F4A460",wheat:"#F5DEB3",beige:"#F5F5DC",whitesmoke:"#F5F5F5",mintcream:"#F5FFFA",ghostwhite:"#F8F8FF",salmon:"#FA8072",antiquewhite:"#FAEBD7",linen:"#FAF0E6",lightgoldenrodyellow:"#FAFAD2",oldlace:"#FDF5E6",magenta:"#FF00FF",deeppink:"#FF1493",orangered:"#FF4500",tomato:"#FF6347",hotpink:"#FF69B4",coral:"#FF7F50",darkorange:"#FF8C00",lightsalmon:"#FFA07A",orange:"#FFA500",lightpink:"#FFB6C1",pink:"#FFC0CB",gold:"#FFD700",peachpuff:"#FFDAB9",navajowhite:"#FFDEAD",moccasin:"#FFE4B5",bisque:"#FFE4C4",mistyrose:"#FFE4E1",blanchedalmond:"#FFEBCD",papayawhip:"#FFEFD5",lavenderblush:"#FFF0F5",seashell:"#FFF5EE",cornsilk:"#FFF8DC",lemonchiffon:"#FFFACD",floralwhite:"#FFFAF0",snow:"#FFFAFA",lightyellow:"#FFFFE0",ivory:"#FFFFF0"},So=new Int8Array(4),Mn=new Int32Array(So.buffer,0,1),Eo=new Float32Array(So.buffer,0,1),iu=/^\s*rgba?\s*\(/,ou=/^\s*rgba?\s*\(\s*([0-9]*)\s*,\s*([0-9]*)\s*,\s*([0-9]*)(?:\s*,\s*(.*)?)?\)\s*$/;function Qn(r){var n=0,t=0,e=0,a=1,i=r.toLowerCase();if(i==="transparent")return{r:0,g:0,b:0,a:0};if(i in hn)return Qn(hn[i]);if(r[0]==="#")r.length===4?(n=parseInt(r.charAt(1)+r.charAt(1),16),t=parseInt(r.charAt(2)+r.charAt(2),16),e=parseInt(r.charAt(3)+r.charAt(3),16)):(n=parseInt(r.charAt(1)+r.charAt(2),16),t=parseInt(r.charAt(3)+r.charAt(4),16),e=parseInt(r.charAt(5)+r.charAt(6),16)),r.length===9&&(a=parseInt(r.charAt(7)+r.charAt(8),16)/255);else if(iu.test(r)){var s=r.match(ou);s&&(n=+s[1],t=+s[2],e=+s[3],s[4]&&(a=+s[4]))}return{r:n,g:t,b:e,a}}function su(r){var n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:!1,t=Qn(r),e=t.r,a=t.g,i=t.b,s=t.a;return n?[e/255*s,a/255*s,i/255*s,s]:[e/255,a/255,i/255,s]}var Ut={};for(var Rn in hn)Ut[Rn]=it(hn[Rn]),Ut[hn[Rn]]=Ut[Rn];function lu(r,n,t,e,a){return Mn[0]=e<<24|t<<16|n<<8|r,Mn[0]=Mn[0]&4278190079,Eo[0]}function it(r){if(r=r.toLowerCase(),typeof Ut[r]<"u")return Ut[r];var n=Qn(r),t=n.r,e=n.g,a=n.b,i=n.a;i=i*255|0;var s=lu(t,e,a,i);return Ut[r]=s,s}function Ct(r,n){Eo[0]=it(r);var t=Mn[0],e=t&255,a=t>>8&255,i=t>>16&255,s=t>>24&255;return[e,a,i,s]}function Vn(r){var n=r>>>8&255,t=r>>>16&255,e=r>>>24&255,a=r&255;return(a<<24|e<<16|t<<8|n)>>>0}function wo(r,n,t,e){return(t<<24|n<<16|r<<8|e)>>>0}function uu(r,n,t,e,a,i){var s=To(r,t,e,a,i),o=Ee(s,2),l=o[0],u=o[1],d=new Uint8Array(4);r.bindFramebuffer(r.FRAMEBUFFER,n),r.readPixels(l,u,1,1,r.RGBA,r.UNSIGNED_BYTE,d);var c=Ee(d,4),h=c[0],g=c[1],v=c[2],b=c[3];return[h,g,v,b]}function du(r){var n=Qn(r),t=n.r,e=n.g,a=n.b,i=n.a,s=(t/255).toFixed(6),o=(e/255).toFixed(6),l=(a/255).toFixed(6),u=i.toFixed(6);return"vec4(".concat(s,", ").concat(o,", ").concat(l,", ").concat(u,")")}function cu(r,n){if(typeof r!="object"||!r)return r;var t;if(typeof Symbol<"u"&&(t=r[Symbol.toPrimitive])!==void 0){var e=t.call(r,n);if(typeof e!="object")return e;throw new TypeError("@@toPrimitive must return a primitive value.")}return String(r)}function Ao(r){var n=cu(r,"string");return typeof n=="symbol"?n:n+""}function I(r,n,t){return(n=Ao(n))in r?Object.defineProperty(r,n,{value:t,enumerable:!0,configurable:!0,writable:!0}):r[n]=t,r}function za(r,n){var t=Object.keys(r);if(Object.getOwnPropertySymbols){var e=Object.getOwnPropertySymbols(r);n&&(e=e.filter(function(a){return Object.getOwnPropertyDescriptor(r,a).enumerable})),t.push.apply(t,e)}return t}function K(r){for(var n=1;n<arguments.length;n++){var t=arguments[n]!=null?arguments[n]:{};n%2?za(Object(t),!0).forEach(function(e){I(r,e,t[e])}):Object.getOwnPropertyDescriptors?Object.defineProperties(r,Object.getOwnPropertyDescriptors(t)):za(Object(t)).forEach(function(e){Object.defineProperty(r,e,Object.getOwnPropertyDescriptor(t,e))})}return r}function me(r,n){if(!(r instanceof n))throw new TypeError("Cannot call a class as a function")}function Ma(r,n){for(var t=0;t<n.length;t++){var e=n[t];e.enumerable=e.enumerable||!1,e.configurable=!0,"value"in e&&(e.writable=!0),Object.defineProperty(r,Ao(e.key),e)}}function be(r,n,t){return n&&Ma(r.prototype,n),t&&Ma(r,t),Object.defineProperty(r,"prototype",{writable:!1}),r}function jt(r){return jt=Object.setPrototypeOf?Object.getPrototypeOf.bind():function(n){return n.__proto__||Object.getPrototypeOf(n)},jt(r)}function Ro(){try{var r=!Boolean.prototype.valueOf.call(Reflect.construct(Boolean,[],function(){}))}catch{}return(Ro=function(){return!!r})()}function hu(r){if(r===void 0)throw new ReferenceError("this hasn't been initialised - super() hasn't been called");return r}function fu(r,n){if(n&&(typeof n=="object"||typeof n=="function"))return n;if(n!==void 0)throw new TypeError("Derived constructors may only return object or undefined");return hu(r)}function Ie(r,n,t){return n=jt(n),fu(r,Ro()?Reflect.construct(n,t||[],jt(r).constructor):n.apply(r,t))}function Nr(r,n){return Nr=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(t,e){return t.__proto__=e,t},Nr(r,n)}function Fe(r,n){if(typeof n!="function"&&n!==null)throw new TypeError("Super expression must either be null or a function");r.prototype=Object.create(n&&n.prototype,{constructor:{value:r,writable:!0,configurable:!0}}),Object.defineProperty(r,"prototype",{writable:!1}),n&&Nr(r,n)}function gu(r){if(Array.isArray(r))return Fr(r)}function vu(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function pu(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function ce(r){return gu(r)||vu(r)||aa(r)||pu()}function _e(r){"@babel/helpers - typeof";return _e=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(n){return typeof n}:function(n){return n&&typeof Symbol=="function"&&n.constructor===Symbol&&n!==Symbol.prototype?"symbol":typeof n},_e(r)}function gt(r){return _e(r)==="object"&&r!==null&&"attribute"in r}function mu(){var r=`
float sdf_circle(vec2 uv, float size) {
  return length(uv) - size;
}
`;return{name:"circle",glsl:r,uniforms:[]}}function Do(r){var n,t=WebGL2RenderingContext,e=t.UNSIGNED_BYTE,a=(n=void 0)!==null&&n!==void 0?n:{attribute:"color"};if(!gt(a)){var i=a,s=`
vec4 layer_fill() {
  return `.concat(du(i),`;
}
`);return{name:"fill",uniforms:[],attributes:[],glsl:s}}var o=a.attribute,l=`
vec4 layer_fill(vec4 v_fillColor) {
  return v_fillColor;
}
`;return{name:"fill",uniforms:[],attributes:[{name:"fillColor",size:4,type:e,normalized:!0,source:o}],glsl:l}}function Kt(r){{var n=`
// Plain solid color layer
vec4 layer_plain(EdgeContext ctx) {
  return v_color;
}
`;return{name:"plain",glsl:n,uniforms:[],attributes:[]}}}function Co(){var r=`
// Position at parameter t ∈ [0, 1]
vec2 path_straight_position(float t, vec2 source, vec2 target) {
  return mix(source, target, t);
}

// Total length of the path (analytical - more efficient than sampling)
float path_straight_length(vec2 source, vec2 target) {
  return length(target - source);
}
`;return{name:"straight",segments:1,minBodyLengthRatio:0,linearParameterization:!0,glsl:r,uniforms:[],attributes:[]}}function ko(r){var n={},t=n.segments,e=t===void 0?32:t,a=`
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
`;return{name:"loop",segments:e,glsl:a,needsNodeSize:!0,uniforms:[],attributes:[{name:"loopRadius",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopAngle",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopSpread",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopFixedOrientation",size:1,type:WebGL2RenderingContext.FLOAT}],variables:{loopRadius:{type:"number",default:4},loopAngle:{type:"number",default:Math.PI/4},loopSpread:{type:"number",default:80*Math.PI/180},loopFixedOrientation:{type:"number",default:0}},spread:{variable:"loopRadius",compute:function(s){return s+4}}}}function bu(r){return _e(r)==="object"&&"glsl"in r&&!("attributes"in r)}function yu(r){return _e(r)==="object"&&"glsl"in r&&!("attributes"in r)}var Gr={shapes:[mu()],variables:{},layers:[Do()],label:{},backdrop:{},labelAttachments:{}},Wn={paths:[Co(),ko()],extremities:[],variables:{},layers:[Kt()],defaultHead:"none",defaultTail:"none",label:{}},zr=["nodes","topNodes"],Mr=["edges","topEdges"],Wr=[].concat(Mr,zr),xu={nodes:Gr,edges:Wn,depthLayers:ce(Wr)},_u=function(n){return n},Tu=function(n){return n*n},Su=function(n){return n*(2-n)},Eu=function(n){return(n*=2)<1?.5*n*n:-.5*(--n*(n-2)-1)},wu=function(n){return n*n*n},Au=function(n){return--n*n*n+1},Ru=function(n){return(n*=2)<1?.5*n*n*n:.5*((n-=2)*n*n+2)},Du=function(n){return n===0?0:Math.pow(2,10*(n-1))},Cu=function(n){return n===1?1:1-Math.pow(2,-10*n)},ku=function(n){return n===0?0:n===1?1:n<.5?Math.pow(2,10*(2*n-1))/2:(2-Math.pow(2,-10*(2*n-1)))/2},Wa={linear:_u,quadraticIn:Tu,quadraticOut:Su,quadraticInOut:Eu,cubicIn:wu,cubicOut:Au,cubicInOut:Ru,exponentialIn:Du,exponentialOut:Cu,exponentialInOut:ku};function Lo(r){return r?typeof r=="function"?r:Wa[r]:Wa.linear}function ia(r){return _e(r)==="object"&&r!==null&&"attribute"in r}function Po(r){return typeof r=="function"}function Io(r){return _e(r)==="object"&&r!==null&&"when"in r&&typeof r.when=="function"&&"then"in r}function Fo(r){return _e(r)==="object"&&r!==null&&"whenState"in r&&"then"in r}function No(r){return _e(r)==="object"&&r!==null&&"whenData"in r&&"then"in r}var Lu={isHovered:!1,isLabelHovered:!1,isHidden:!1,isHighlighted:!1,isDragged:!1},Pu={isHovered:!1,isLabelHovered:!1,isHidden:!1,isHighlighted:!1,parallelIndex:0,parallelCount:1},Iu={isIdle:!0,isPanning:!1,isZooming:!1,isDragging:!1,hasHovered:!1,hasHighlighted:!1};function Fu(r){return K(K({},Lu),r)}function Nu(r){return K(K({},Pu),r)}function Ba(r){return K(K({},Iu),r)}var Go={x:{attribute:"x"},y:{attribute:"y"},size:{whenState:"isHovered",then:{attribute:"size",defaultValue:12},else:{attribute:"size",defaultValue:10}},color:{attribute:"color",defaultValue:"#666"},label:{attribute:"label"},visibility:{whenState:"isHidden",then:"hidden",else:"visible"},labelVisibility:{whenState:"isHovered",then:"visible",else:"auto"},backdropVisibility:{whenState:"isHovered",then:"visible",else:"hidden"},backdropColor:"#ffffff",backdropShadowColor:"rgba(0, 0, 0, 0.5)",backdropShadowBlur:12,backdropPadding:6},zo={size:{attribute:"size",defaultValue:1},color:{attribute:"color",defaultValue:"#ccc"},label:{attribute:"label"},visibility:{whenState:"isHidden",then:"hidden",else:"visible"}},Oa={nodes:Go,edges:zo},hr={nodes:K(K({},Go),{},{depth:{whenState:"isHovered",then:"topNodes",else:"nodes"}}),edges:K(K({},zo),{},{depth:{whenState:["isHighlighted","isHovered"],then:"topEdges",else:"edges"}})};function Gu(r){return"min"in r||"max"in r||"minValue"in r||"maxValue"in r||"easing"in r}function zu(r){return"dict"in r}function Jn(r,n){return typeof r=="string"?n[r]===!0:Array.isArray(r)?r.every(function(t){return n[t]===!0}):_e(r)==="object"&&r!==null?Object.entries(r).every(function(t){var e=Ee(t,2),a=e[0],i=e[1];return n[a]===i}):!1}function Mu(r,n){var t=n[r.attribute];return t===void 0?r.defaultValue:t}function Wu(r,n,t){var e,a,i,s,o=n[r.attribute];if(o===void 0)return r.defaultValue;var l=Number(o);if(isNaN(l))return r.defaultValue;if(r.min===void 0&&r.max===void 0)return l;var u=(e=r.minValue)!==null&&e!==void 0?e:l,d=(a=r.maxValue)!==null&&a!==void 0?a:l;if(d===u){var c;return(c=r.min)!==null&&c!==void 0?c:l}var h=(l-u)/(d-u);h=Math.max(0,Math.min(1,h));var g=Lo(r.easing);h=g(h);var v=(i=r.min)!==null&&i!==void 0?i:0,b=(s=r.max)!==null&&s!==void 0?s:1;return v+h*(b-v)}function Bu(r,n){var t=n[r.attribute];if(t===void 0)return r.defaultValue;var e=String(t);return e in r.dict?r.dict[e]:r.defaultValue}function Ou(r,n,t){return zu(r)?Bu(r,n):Gu(r)?Wu(r,n):Mu(r,n)}function Mo(r,n){return typeof r=="string"?!!n[r]:Array.isArray(r)?r.every(function(t){return!!n[t]}):_e(r)==="object"&&r!==null?Object.entries(r).every(function(t){var e=Ee(t,2),a=e[0],i=e[1];return n[a]===i}):!1}function Bn(r,n,t,e,a,i){if(r==null)return i;if(_e(r)!=="object"&&typeof r!="function")return r;if(Io(r)){var s=r.when(n,t,e,a)?r.then:r.else;return s===void 0?i:Bn(s,n,t,e,a,i)}if(Fo(r)){var o=Jn(r.whenState,t)?r.then:r.else;return o===void 0?i:Bn(o,n,t,e,a,i)}if(No(r)){var l=Mo(r.whenData,n)?r.then:r.else;return l===void 0?i:Bn(l,n,t,e,a,i)}if(Po(r)){var u=r(n,t,e,a);return u??i}if(ia(r)){var d=Ou(r,n);return d??i}return r}function tt(r){if(r==null)return"static";if(Io(r))return"graph-state";if(Fo(r)){var n=tt(r.then),t=r.else!==void 0?tt(r.else):"static";return Xe("item-state",Xe(n,t))}if(No(r)){var e=tt(r.then),a=r.else!==void 0?tt(r.else):"static";return Xe(e,a)}return Po(r)?"graph-state":(ia(r),"static")}function Xe(r,n){return r==="graph-state"||n==="graph-state"?"graph-state":r==="item-state"||n==="item-state"?"item-state":"static"}function Ua(r){if(!r)return{dependency:"static",xAttribute:null,yAttribute:null};var n=Array.isArray(r)?r:[r],t="static",e=null,a=null,i=$(n),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;if("matchData"in o&&"cases"in o)for(var l=o.cases,u=0,d=Object.values(l);u<d.length;u++)for(var c=d[u],h=0,g=Object.values(c);h<g.length;h++){var v=g[h];t=Xe(t,tt(v))}else if("matchState"in o&&"cases"in o){t=Xe(t,"item-state");for(var b=o.cases,m=0,f=Object.values(b);m<f.length;m++)for(var x=f[m],y=0,p=Object.values(x);y<p.length;y++){var _=p[y];t=Xe(t,tt(_))}}else if("when"in o&&"then"in o)t="graph-state";else if("whenState"in o){t=Xe(t,"item-state");var T=o.then;if(T&&_e(T)==="object")for(var w=0,E=Object.values(T);w<E.length;w++){var D=E[w];t=Xe(t,tt(D))}var R=o.else;if(R&&_e(R)==="object")for(var G=0,C=Object.values(R);G<C.length;G++){var S=C[G];t=Xe(t,tt(S))}}else if("whenData"in o){var F=o.then;if(F&&_e(F)==="object")for(var z=0,P=Object.values(F);z<P.length;z++){var A=P[z];t=Xe(t,tt(A))}var k=o.else;if(k&&_e(k)==="object")for(var N=0,M=Object.values(k);N<M.length;N++){var V=M[N];t=Xe(t,tt(V))}}else for(var j=0,U=Object.entries(o);j<U.length;j++){var X=Ee(U[j],2),O=X[0],J=X[1];if(!sa.has(O)&&(t=Xe(t,tt(J)),(O==="x"||O==="y")&&ia(J))){var ae=J.attribute;O==="x"&&!e&&(e=ae),O==="y"&&!a&&(a=ae)}}}}catch(le){i.e(le)}finally{i.f()}return{dependency:t,xAttribute:e,yAttribute:a}}var ft={size:10,color:"#666",opacity:1,shape:"circle",rotationAlignment:"viewport",labelRotationAlignment:"viewport",visibility:"visible",depth:"nodes",zIndex:0,label:"",labelColor:"#000",labelSize:12,labelFont:"sans-serif",labelVisibility:"auto",labelPosition:"right",labelAngle:0,labelDepth:"nodes",backdropVisibility:"hidden",backdropColor:"transparent",backdropShadowColor:"transparent",backdropShadowBlur:0,backdropPadding:0,backdropBorderColor:"transparent",backdropBorderWidth:0,backdropCornerRadius:0,backdropLabelPadding:-1,backdropArea:"both",labelAttachment:null,labelAttachmentPlacement:"below"},oa={size:1,color:"#ccc",opacity:1,path:"straight",selfLoopPath:"loop",parallelSpread:.25,tail:"none",head:"none",visibility:"visible",depth:"edges",zIndex:0,label:"",labelColor:"#666",labelVisibility:"auto",labelDepth:"edges"},sa=new Set(["when","whenState","whenData","then","else"]),ja=Object.keys(ft),Uu=Object.values(ft),Ha=Object.keys(oa),ju=Object.values(oa);function Nt(r,n,t,e,a,i,s){for(var o in n){var l;if(!sa.has(o)){var u=(l=r[o])!==null&&l!==void 0?l:s[o];r[o]=Bn(n[o],t,e,a,i,u)}}"depth"in n&&!("labelDepth"in n)&&(r.labelDepth=r.depth)}function Wo(r,n,t,e,a,i,s){var o=$(n),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;if("matchData"in u&&"cases"in u){var d,c=String((d=t[u.matchData])!==null&&d!==void 0?d:""),h=u.cases;c in h&&Nt(r,h[c],t,e,a,i,s)}else if("matchState"in u&&"cases"in u){var g,v=String((g=e[u.matchState])!==null&&g!==void 0?g:""),b=u.cases;v in b&&Nt(r,b[v],t,e,a,i,s)}else if("when"in u&&"then"in u){var m=u.when;if(!m(t,e,a,i))continue;Nt(r,u.then,t,e,a,i,s)}else if("whenState"in u&&"then"in u){if(!Jn(u.whenState,e))continue;Nt(r,u.then,t,e,a,i,s)}else if("whenData"in u&&"then"in u){if(!Mo(u.whenData,t))continue;Nt(r,u.then,t,e,a,i,s)}else Nt(r,u,t,e,a,i,s)}}catch(f){o.e(f)}finally{o.f()}}function $a(r,n,t,e,a,i){for(var s=i||{},o=s,l=0,u=ja.length;l<u;l++)o[ja[l]]=Uu[l];if(o.x=void 0,o.y=void 0,o.labelBackgroundColor=void 0,o.labelBackgroundPadding=void 0,o.labelCursor=void 0,!r){var d,c,h,g,v;return o.x=(d=n.x)!==null&&d!==void 0?d:0,o.y=(c=n.y)!==null&&c!==void 0?c:0,s.size=(h=n.size)!==null&&h!==void 0?h:10,s.color=(g=n.color)!==null&&g!==void 0?g:"#666",s.label=(v=n.label)!==null&&v!==void 0?v:"",s}var b=Array.isArray(r)?r:[r];return Wo(o,b,n,t,e,a,ft),s}function Va(r,n,t,e,a,i){for(var s=i||{},o=s,l=0,u=Ha.length;l<u;l++)o[Ha[l]]=ju[l];if(!r){var d,c,h;return s.size=(d=n.size)!==null&&d!==void 0?d:1,s.color=(c=n.color)!==null&&c!==void 0?c:"#ccc",s.label=(h=n.label)!==null&&h!==void 0?h:"",s}var g=Array.isArray(r)?r:[r];return Wo(o,g,n,t,e,a,oa),typeof o.labelPosition=="number"&&(o.labelPosition=void 0),s}function Hu(r,n,t){var e,a;if(r==null)return t;if(typeof r=="function")return(e=r(n))!==null&&e!==void 0?e:t;if(_e(r)==="object"&&"when"in r){var i,s=r,o=s.when(n),l=o?s.then:s.else;return l===void 0?t:typeof l=="function"?(i=l(n))!==null&&i!==void 0?i:t:l??t}if(_e(r)==="object"&&"whenState"in r){var u,d=r,c=Jn(d.whenState,n),h=c?d.then:d.else;return h===void 0?t:typeof h=="function"?(u=h(n))!==null&&u!==void 0?u:t:h??t}return(a=r)!==null&&a!==void 0?a:t}function qa(r,n){var t={};if(!r)return t;var e=Array.isArray(r)?r:[r],a=$(e),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;if("when"in s&&"then"in s){var o=s.when(n),l=o?s.then:s.else;l&&_e(l)==="object"&&fr(t,l,n)}else if("whenState"in s&&"then"in s){var u=Jn(s.whenState,n),d=u?s.then:s.else;d&&_e(d)==="object"&&fr(t,d,n)}else fr(t,s,n)}}catch(c){a.e(c)}finally{a.f()}return t}function fr(r,n,t){for(var e=0,a=Object.entries(n);e<a.length;e++){var i=Ee(a[e],2),s=i[0],o=i[1];sa.has(s)||(r[s]=Hu(o,t))}}var la=(function(r){function n(){var t;return me(this,n),t=Ie(this,n),t.rawEmitter=t,t}return Fe(n,r),be(n)})(Jr.EventEmitter),$u=xu;function Xa(r,n){var t=n.size;if(t!==0){var e=r.length;r.length+=t;var a=0;n.forEach(function(i){r[e+a]=i,a++})}}function Vu(r){r=r||{};for(var n=0,t=arguments.length<=1?0:arguments.length-1;n<t;n++){var e=n+1<1||arguments.length<=n+1?void 0:arguments[n+1];e&&Object.assign(r,e)}return r}function on(r,n){for(var t in n)if(Object.prototype.hasOwnProperty.call(n,t)&&n[t]!==r[t])return!0;return!1}function qu(r,n){var t=r,e=n;for(var a in t)if(Object.prototype.hasOwnProperty.call(t,a)&&t[a]!==e[a])return!1;for(var i in e)if(Object.prototype.hasOwnProperty.call(e,i)&&e[i]!==t[i])return!1;return!0}function Gt(r,n,t){t?r.add(n):r.delete(n)}var gr,Ya;function er(){return Ya||(Ya=1,gr=function(n){return n!==null&&typeof n=="object"&&typeof n.addUndirectedEdgeWithKey=="function"&&typeof n.dropNode=="function"&&typeof n.multi=="boolean"}),gr}var Xu=er();const Yu=Qr(Xu);var Ku={easing:"quadraticInOut",duration:150};function Rt(r){return r.labelVisibility==="visible"&&r.visibility!=="hidden"}function Ka(r){return r.backdropVisibility==="visible"&&r.visibility!=="hidden"}function vr(r){return[r.rotationAlignment==="graph"?1:0,r.labelRotationAlignment==="graph"?1:0]}function Za(r,n,t){var e=r[n];if(e)for(var a=0;a<e.length;a++){var i=e[a];if(!(t<i.offset||t>=i.offset+i.count)){if(i.count===1)e.splice(a,1);else if(t===i.offset)i.offset++,i.count--;else if(t===i.offset+i.count-1)i.count--;else{var s=t+1,o=i.offset+i.count-s;i.count=t-i.offset,e.splice(a+1,0,{offset:s,count:o})}return}}}function Qa(r,n,t){if(!r[n]){r[n]=[{offset:t,count:1}];return}for(var e=r[n],a=e.length,i=0;i<e.length;i++)if(t<e[i].offset){a=i;break}var s=a>0?e[a-1]:null,o=a<e.length?e[a]:null,l=s&&s.offset+s.count===t,u=o&&t+1===o.offset;l&&u?(s.count+=1+o.count,e.splice(a,1)):l?s.count++:u?(o.offset--,o.count++):e.splice(a,0,{offset:t,count:1})}function Zu(r){if(!Yu(r))throw new Error("Sigma: invalid graph instance.")}function Br(r){var n=Ee(r.x,2),t=n[0],e=n[1],a=Ee(r.y,2),i=a[0],s=a[1],o=Math.max(e-t,s-i),l=(e+t)/2,u=(s+i)/2;(o===0||Math.abs(o)===1/0||isNaN(o))&&(o=1),isNaN(l)&&(l=0),isNaN(u)&&(u=0);var d=function(h){return{x:.5+(h.x-l)/o,y:.5+(h.y-u)/o}};return d.applyTo=function(c){c.x=.5+(c.x-l)/o,c.y=.5+(c.y-u)/o},d.inverse=function(c){return{x:l+o*(c.x-.5),y:u+o*(c.y-.5)}},d.ratio=o,d}var ua={hideEdgesOnMove:!1,hideLabelsOnMove:!1,renderLabels:!0,renderEdgeLabels:!1,edgeLabelAnchors:"nodeLabels",enableEdgeEvents:!1,nodeLabelEvents:!1,edgeLabelEvents:!1,pickingDownSizingRatio:2,nodePickingPadding:0,edgePickingPadding:4,labelPickingPadding:10,stagePadding:30,minEdgeThickness:1.7,antiAliasingFeather:1,antialiasEdges:!0,antialiasNodes:!0,dragTimeout:100,draggedEventsTolerance:3,inertiaDuration:200,inertiaRatio:3,zoomDuration:250,zoomingRatio:1.7,doubleClickTimeout:300,doubleClickZoomingRatio:2.2,doubleClickZoomingDuration:200,tapMoveTolerance:10,zoomToSizeRatioFunction:Math.sqrt,itemSizesReference:"positions",autoRescale:!0,autoRescaleContent:"positions",enableNodeDrag:!1,getDraggedNodes:function(n){return[n]},dragPositionToAttributes:null,labelDensity:1,labelGridCellSize:100,labelRenderedSizeThreshold:6,labelPixelSnapping:!0,minCameraRatio:null,maxCameraRatio:null,enableCameraZooming:!0,enableCameraPanning:!0,enableCameraRotation:!0,enableCameraMouseRotation:!0,cameraPanBoundaries:null,gestureTarget:"graph",sharedGestureWheelMessage:"Use Ctrl + scroll to zoom the graph",sharedGestureAppleWheelMessage:"Use ⌘ + scroll to zoom the graph",sharedGestureTouchMessage:"Use two fingers to move the graph",allowInvalidContainer:!1,DEBUG_displayPickingLayer:!1,DEBUG_logShaders:!1,DEBUG_logRenderStats:!1,DEBUG_gpuTimerQueries:!1};function pr(r){if(typeof r.labelDensity!="number"||r.labelDensity<0)throw new Error("Settings: invalid `labelDensity`. Expecting a positive number.");var n=r.minCameraRatio,t=r.maxCameraRatio;if(typeof n=="number"&&typeof t=="number"&&t<n)throw new Error("Settings: invalid camera ratio boundaries. Expecting `maxCameraRatio` to be greater than `minCameraRatio`.")}function Qu(r){return Vu({},ua,r)}var Ju=new Set(["italic","oblique"]),ed=new Set(["bold","bolder","lighter"]);function mr(r){for(var n="normal",t="normal",e=r.trim(),a=e.split(/\s+/),i=0,s=0;s<a.length;s++){var o=a[s].toLowerCase();if(Ju.has(o))t=o,i=s+1;else if(ed.has(o)||/^\d{3}$/.test(o))n=o,i=s+1;else if(o==="normal")i=s+1;else break}var l=a.slice(i).join(" ");return{family:l||e,weight:n,style:t}}function yn(r,n,t){var e=document.createElement(r);if(n)for(var a in n)e.style[a]=n[a];if(t)for(var i in t)e.setAttribute(i,t[i]);return e}function Or(){return typeof window.devicePixelRatio<"u"?window.devicePixelRatio:1}function td(r){var n=r.type===WebGL2RenderingContext.FLOAT&&!r.normalized,t=r.type===WebGL2RenderingContext.UNSIGNED_BYTE&&r.size===4&&r.normalized;if(!n&&!t)throw new Error('Attribute "'.concat(r.name,'" is invalid: only non-normalized FLOAT and normalized UNSIGNED_BYTE with size 4 are supported.'));return r.normalized?1:r.size}function br(r){var n=0;return r.forEach(function(t){return n+=td(t)}),n}function Bo(r,n,t){var e=r==="VERTEX"?n.VERTEX_SHADER:n.FRAGMENT_SHADER,a=n.createShader(e);if(a===null)throw new Error("loadShader: error while creating the shader");n.shaderSource(a,t),n.compileShader(a);var i=n.getShaderParameter(a,n.COMPILE_STATUS);if(!i){var s=n.getShaderInfoLog(a);throw n.deleteShader(a),new Error(`loadShader: error while compiling the shader:
`.concat(s,`
`).concat(t))}return a}function da(r,n){return Bo("VERTEX",r,n)}function ca(r,n){return Bo("FRAGMENT",r,n)}function ha(r,n){var t=r.createProgram();if(t===null)throw new Error("loadProgram: error while creating the program.");var e,a;for(e=0,a=n.length;e<a;e++)r.attachShader(t,n[e]);r.linkProgram(t);var i=r.getProgramParameter(t,r.LINK_STATUS);if(!i){var s=r.getProgramInfoLog(t);throw r.deleteProgram(t),new Error("loadProgram: error while linking the program: ".concat(s))}return t}function Ja(r){var n=r.gl,t=r.buffer,e=r.program,a=r.vertexShader,i=r.fragmentShader;n.deleteShader(a),n.deleteShader(i),n.deleteProgram(e),n.deleteBuffer(t)}function Re(r){return r%1===0?r.toFixed(1):r.toString()}var qn=new Map,Oo=new Map,nd=0;function Uo(r,n){var t,e=(t=r.variables)===null||t===void 0||(t=t[n.source||n.name.replace(/^a_/,"")])===null||t===void 0?void 0:t.default,a=typeof e=="number"?e:typeof n.defaultValue=="number"?n.defaultValue:0;return Re(a)}function tr(r,n,t){var e,a=arguments.length>3&&arguments[3]!==void 0?arguments[3]:function(s){return"v_".concat(s.name.replace(/^a_/,""))},i=[n,t].concat(ce(r.uniforms.filter(function(s){return s.type==="float"}).map(function(s){var o;return Re((o=s.value)!==null&&o!==void 0?o:0)})),ce(((e=r.attributes)!==null&&e!==void 0?e:[]).map(a)));return"sdf_".concat(r.name,"(").concat(i.join(", "),")")}function rd(r){var n,t=r.name,e=r.uniforms.filter(function(s){return s.type==="float"&&s.value!==void 0&&s.value!==0}).map(function(s){return"".concat(s.name.replace("u_",""),"=").concat(s.value)}).sort(),a=((n=r.attributes)!==null&&n!==void 0?n:[]).map(function(s){var o;return"".concat(s.name,"@").concat((o=s.source)!==null&&o!==void 0?o:"","=").concat(Uo(r,s))}),i=[].concat(ce(e),ce(a));return i.length>0&&(t+="#"+i.join("#")),t}function ad(r){var n=rd(r);if(!qn.has(n)){var t={},e=$(r.uniforms),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;i.type==="float"&&i.value!==void 0&&(t[i.name]=i.value)}}catch(s){e.e(s)}finally{e.f()}qn.set(n,{shape:r,uniformValues:t,slug:n}),Oo.set(n,nd++)}return n}function On(r){var n;return(n=Oo.get(r))!==null&&n!==void 0?n:-1}function jo(r){var n=[],t=new Set,e=new Set,a=/mat2 rotate2D\(float angle\)\s*\{[^}]+\}/,i=$(r),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;if(!e.has(o.name)){e.add(o.name);var l=o.glsl;a.test(l)&&(t.has("rotate2D")?l=l.replace(a,""):t.add("rotate2D")),n.push(l)}}}catch(u){i.e(u)}finally{i.f()}return n.join(`
`)}function id(){return jo(Array.from(qn.values()).map(function(r){return r.shape}))}function od(r){var n=Array.from(qn.entries());if(n.length===0)return`
float querySDF(int shapeId, vec2 uv, float size) {
  return length(uv) - size;
}
`;var t=n.map(function(e,a){var i=Ee(e,2),s=i[0],o=i[1].shape,l=tr(o,"uv","size",function(u){var d=u.name.replace(/^a_/,"");return r!=null&&r.has(d)?"g_".concat(d):Uo(o,u)});return"    case ".concat(a,": return ").concat(l,"; // ").concat(s)}).join(`
`);return`
float querySDF(int shapeId, vec2 uv, float size) {
  switch (shapeId) {
`.concat(t,`
    default: return length(uv) - size;
  }
}
`)}function fa(r){return jo(r)}function _n(r){return ce(new Map(r.flatMap(function(n){return n.uniforms}).map(function(n){return[n.name,n]})).values())}function sd(r,n){if(r.length===0)return`
void queryNodeSDF(int shapeId, vec2 uv, float size) {
  context.sdf = length(uv) - size;
  context.inradiusFactor = 1.0;
}
`;var t=function(c){return tr(c,"uv","size")},e=function(c){var h,g;return(h=c.inradiusFactorGLSL)!==null&&h!==void 0?h:Re((g=c.inradiusFactor)!==null&&g!==void 0?g:1)};if(r.length===1){var a=r[0];return`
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
`)}var fn={right:0,left:1,above:2,below:3,over:4},xn=5,ei=3,Ho=`
float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
float nodeRadiusGraphSpace = nodeSize * u_correctionRatio / u_sizeRatio * 2.0;
float nodeRadiusNDC = nodeRadiusGraphSpace * matrixScaleX;
float nodeRadiusPixels = nodeRadiusNDC * u_resolution.x / 2.0;
`,$o=`
mat2 rotate2D(float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return mat2(c, -s, s, c);
}
`,Vo=`
vec2 getLabelDirection(float positionMode) {
  if (positionMode < 0.5) return vec2(1.0, 0.0);   // Right
  if (positionMode < 1.5) return vec2(-1.0, 0.0);  // Left
  if (positionMode < 2.5) return vec2(0.0, -1.0);  // Above
  if (positionMode < 3.5) return vec2(0.0, 1.0);   // Below
  return vec2(0.0);                                 // Over (centered)
}
`,ld=`
float sdfBox(vec2 p, vec2 halfSize) {
  vec2 d = abs(p) - halfSize;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
`,ud=`
float sdfRotatedBox(vec2 p, vec2 halfSize, float angle) {
  float c = cos(-angle);
  float s = sin(-angle);
  vec2 rotatedP = mat2(c, -s, s, c) * p;
  return sdfBox(rotatedP, halfSize);
}
`,dd=`
float sdfRoundedBox(vec2 p, vec2 halfSize, float radius) {
  vec2 d = abs(p) - halfSize + radius;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
}
`,cd=`
float sdfRoundedRotatedBox(vec2 p, vec2 halfSize, float angle, float radius) {
  float c = cos(-angle);
  float s = sin(-angle);
  vec2 rotatedP = mat2(c, -s, s, c) * p;
  return sdfRoundedBox(rotatedP, halfSize, radius);
}
`,qo=`
vec2 labelBoxCenter(float positionMode, float labelStart, vec2 halfSize, float textHalfY) {
  if (positionMode < 0.5) return vec2(labelStart + halfSize.x, 0.0);    // right
  if (positionMode < 1.5) return vec2(-(labelStart + halfSize.x), 0.0); // left
  if (positionMode < 2.5) return vec2(0.0, -(labelStart + textHalfY));  // above
  if (positionMode < 3.5) return vec2(0.0, labelStart + textHalfY);     // below
  return vec2(0.0);                                                     // over
}
`,ga=2,dt=`
vec4 readNodeData(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(ga,`;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  return texelFetch(nodeDataTexture, coord, 0);
}
`),Lt=`
vec4 readNodeFlags(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(ga,` + 1;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  return texelFetch(nodeDataTexture, coord, 0);
}
`),hd=`
vec4 readNodeColor(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(ga,` + 1;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  vec4 texel = texelFetch(nodeDataTexture, coord, 0);
  float r = floor(texel.b / 65536.0);
  float g = floor(mod(texel.b, 65536.0) / 256.0);
  float b = mod(texel.b, 256.0);
  return vec4(r / 255.0, g / 255.0, b / 255.0, texel.a);
}
`),Zt=`
vec4 readFrameTexel(sampler2D frameTexture, int frameTextureWidth, int index) {
  ivec2 coord = ivec2(index % frameTextureWidth, index / frameTextureWidth);
  return texelFetch(frameTexture, coord, 0);
}
`;function fd(r,n){var t=function(s){return tr(s,"uv","size")};if(r.length===1)return{code:ti(t(r[0])),multiShape:!1};var e=r.map(function(i,s){return"    case ".concat(n?n[s]:s,": return ").concat(t(i),";")}).join(`
`),a=`
float queryShapeSDF(int shapeId, vec2 uv, float size) {
  switch (shapeId) {
`.concat(e,`
    default: return `).concat(t(r[0]),`;
  }
}
int g_shapeId;
`).concat(ti("queryShapeSDF(g_shapeId, uv, size)"),`
`);return{code:a,multiShape:!0}}function ti(r){return`
float findEdgeDistance(vec2 direction, float size) {
  float lo = 0.0, hi = 2.0;
  for (int i = 0; i < 8; i++) {
    float mid = (lo + hi) * 0.5;
    vec2 uv = direction * mid;
    if (`.concat(r,` < 0.0) lo = mid; else hi = mid;
  }
  return (lo + hi) * 0.5;
}
`)}function gd(r,n){for(;!{}.hasOwnProperty.call(r,n)&&(r=jt(r))!==null;);return r}function Ur(){return Ur=typeof Reflect<"u"&&Reflect.get?Reflect.get.bind():function(r,n,t){var e=gd(r,n);if(e){var a=Object.getOwnPropertyDescriptor(e,n);return a.get?a.get.call(arguments.length<3?r:t):a.value}},Ur.apply(null,arguments)}function Pe(r,n,t,e){var a=Ur(jt(r.prototype),n,t);return typeof a=="function"?function(i){return a.apply(t,i)}:a}var vd=1024,pd=1.5,Xo=-1,va=(function(){function r(n,t){var e=arguments.length>2&&arguments[2]!==void 0?arguments[2]:vd;me(this,r),I(this,"texture",null),I(this,"dirty",!1),I(this,"dirtyRangeStart",1/0),I(this,"dirtyRangeEnd",-1),I(this,"indexMap",new Map),I(this,"freeIndices",[]),I(this,"nextIndex",0),this.gl=n,this.maxTextureSize=n.getParameter(n.MAX_TEXTURE_SIZE),this.TEXELS_PER_ITEM=t,this.capacity=this.roundUpToPowerOfTwo(e);var a=this.computeTextureDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.data=new Float32Array(this.textureWidth*this.textureHeight*4),this.createTexture()}return be(r,[{key:"computeTextureDimensions",value:function(t){var e=t*this.TEXELS_PER_ITEM,a=Math.min(e,this.maxTextureSize),i=Math.ceil(e/a);return{width:a,height:i}}},{key:"roundUpToPowerOfTwo",value:function(t){return Math.pow(2,Math.ceil(Math.log2(Math.max(1,t))))}},{key:"createTexture",value:function(){var t=this.gl;this.texture=t.createTexture(),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture),t.texImage2D(t.TEXTURE_2D,0,t.RGBA32F,this.textureWidth,this.textureHeight,0,t.RGBA,t.FLOAT,this.data),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),t.bindTexture(t.TEXTURE_2D,null)}},{key:"resize",value:function(t){if(!(t<=this.capacity)){var e=this.roundUpToPowerOfTwo(Math.ceil(t*pd)),a=this.gl,i=this.computeTextureDimensions(e),s=new Float32Array(i.width*i.height*4);s.set(this.data),this.texture&&a.deleteTexture(this.texture),this.data=s,this.capacity=e,this.textureWidth=i.width,this.textureHeight=i.height,this.createTexture(),this.dirty=!0,this.dirtyRangeStart=0,this.dirtyRangeEnd=this.nextIndex}}},{key:"allocate",value:function(t){var e=this.indexMap.get(t);if(e!==void 0)return e;var a;return this.freeIndices.length>0?a=this.freeIndices.pop():(a=this.nextIndex++,a>=this.capacity&&this.resize(a+1)),this.indexMap.set(t,a),a}},{key:"free",value:function(t){var e=this.indexMap.get(t);if(e!==void 0){this.indexMap.delete(t),this.freeIndices.push(e);for(var a=e*this.TEXELS_PER_ITEM*4,i=0;i<this.TEXELS_PER_ITEM*4;i++)this.data[a+i]=0;this.markDirty(e)}}},{key:"getIndex",value:function(t){var e;return(e=this.indexMap.get(t))!==null&&e!==void 0?e:-1}},{key:"has",value:function(t){return this.indexMap.has(t)}},{key:"markDirty",value:function(t){this.dirty=!0,this.dirtyRangeStart=Math.min(this.dirtyRangeStart,t),this.dirtyRangeEnd=Math.max(this.dirtyRangeEnd,t+1)}},{key:"upload",value:function(){if(!(!this.dirty||!this.texture)){var t=this.gl,e=this.textureWidth;t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture);var a=this.dirtyRangeStart*this.TEXELS_PER_ITEM,i=Math.min(this.dirtyRangeEnd*this.TEXELS_PER_ITEM,this.capacity*this.TEXELS_PER_ITEM);if(a<i)for(var s=Math.floor(a/e),o=Math.floor((i-1)/e),l=s;l<=o;l++){var u=l*e,d=Math.min(u+e,this.capacity*this.TEXELS_PER_ITEM),c=Math.max(a,u),h=Math.min(i,d);if(c<h){var g=c-u,v=h-c,b=this.data.subarray(c*4,h*4);t.texSubImage2D(t.TEXTURE_2D,0,g,l,v,1,t.RGBA,t.FLOAT,b)}}t.bindTexture(t.TEXTURE_2D,null),this.dirty=!1,this.dirtyRangeStart=1/0,this.dirtyRangeEnd=-1}}},{key:"bind",value:function(t){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.texture)}},{key:"getTexture",value:function(){return this.texture}},{key:"getCapacity",value:function(){return this.capacity}},{key:"getTextureWidth",value:function(){return this.textureWidth}},{key:"getTextureHeight",value:function(){return this.textureHeight}},{key:"getTexelsPerItem",value:function(){return this.TEXELS_PER_ITEM}},{key:"getCount",value:function(){return this.indexMap.size}},{key:"getHighWaterMark",value:function(){return this.nextIndex}},{key:"isDirty",value:function(){return this.dirty}},{key:"clear",value:function(){this.indexMap.clear(),this.freeIndices=[],this.nextIndex=0,this.data.fill(0),this.dirty=!0,this.dirtyRangeStart=0,this.dirtyRangeEnd=this.capacity}},{key:"restore",value:function(){this.createTexture(),this.dirty=!1,this.dirtyRangeStart=1/0,this.dirtyRangeEnd=-1}},{key:"kill",value:function(){this.texture&&(this.gl.deleteTexture(this.texture),this.texture=null),this.indexMap.clear(),this.freeIndices=[]}}])})();function Ke(r){var n={},t={},e=0,a=$(r),i;try{for(a.s();!(i=a.n()).done;){var s=i.value,o=$(s.attributes),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.name.replace(/^a_/,"");d in n||(n[d]=e,t[d]=u,e+=u.size)}}catch(c){o.e(c)}finally{o.f()}}}catch(c){a.e(c)}finally{a.f()}return{floatsPerItem:e,texelsPerItem:Math.max(1,Math.ceil(e/4)),offsets:n,specs:t}}var nr=(function(r){function n(t,e,a){var i;return me(this,n),i=Ie(this,n,[t,e.texelsPerItem,a]),i.floatsPerItem=e.floatsPerItem,i}return Fe(n,r),be(n,[{key:"updateAllAttributes",value:function(e,a){var i=this.indexMap.get(e);i===void 0&&(i=this.allocate(e));for(var s=i*this.TEXELS_PER_ITEM*4,o=Math.min(a.length,this.floatsPerItem),l=0;l<o;l++)this.data[s+l]=a[l];this.markDirty(i)}},{key:"updateAllAttributesAtRow",value:function(e,a){e>=this.capacity&&this.resize(e+1);for(var i=e*this.TEXELS_PER_ITEM*4,s=Math.min(a.length,this.floatsPerItem),o=0;o<s;o++)this.data[i+o]=a[o];this.markDirty(e)}}])})(va);function rr(r,n,t){for(var e=[],a=new Set,i=0;i<r.length;i++){var s=r[i],o=$(s.attributes),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.name.replace(/^a_/,"");if(!a.has(d)){a.add(d);var c=n.offsets[d];if(c!==void 0){var h=t?.get(i);e.push({sourceKey:u.source||d,packedOffset:c,size:u.size,isColor:u.size===4&&!!u.normalized,defaultNum:typeof u.defaultValue=="number"?u.defaultValue:u.defaultValue===!0?1:0,defaultColor:typeof u.defaultValue=="string"?u.defaultValue:"",sourceIndex:i,hasLifecycleHook:!!(h!=null&&h.getAttributeData)})}}}}catch(g){o.e(g)}finally{o.f()}}return e}function ar(r,n,t,e,a,i){t.fill(0);for(var s=0,o=r.length;s<o;s++){var l=r[s],u=l.packedOffset,d=void 0;if(l.hasLifecycleHook){var c=a.get(l.sourceIndex-i);d=c.getAttributeData(n,l.sourceKey),d===null&&(d=n[l.sourceKey])}else d=n[l.sourceKey];if(l.isColor){var h=typeof d=="string"?d:l.defaultColor||e,g=Ct(h),v=Ee(g,4),b=v[0],m=v[1],f=v[2],x=v[3];t[u]=b/255,t[u+1]=m/255,t[u+2]=f/255,t[u+3]=x/255}else if(l.size===1)t[u]=typeof d=="number"?d:typeof d=="boolean"?d?1:0:l.defaultNum;else{var y=Array.isArray(d)?d:null;if(y)for(var p=0;p<l.size;p++){var _;t[u+p]=(_=y[p])!==null&&_!==void 0?_:0}}}}var Dn=["r","g","b","a"];function Ht(r,n){var t=r.offsets,e=r.specs,a=r.texelsPerItem,i=r.floatsPerItem,s=Object.keys(t);if(s.length===0||i===0)return{fetchCode:"",varyingAssignments:""};var o=n.varPrefix,l=n.baseTexelExpr,u=n.textureWidthUniform,d=n.textureSamplerUniform,c=n.outputPrefix,h=c===void 0?"v_":c,g=[];g.push("  int ".concat(o,"BaseTexel = ").concat(l,";")),g.push("");for(var v=0;v<a;v++)g.push("  ivec2 ".concat(o,"Coord").concat(v," = ivec2((").concat(o,"BaseTexel + ").concat(v,") % ").concat(u,", (").concat(o,"BaseTexel + ").concat(v,") / ").concat(u,");")),g.push("  vec4 ".concat(o,"Texel").concat(v," = texelFetch(").concat(d,", ").concat(o,"Coord").concat(v,", 0);"));g.push("");for(var b=[],m=function(){var p=x[f],_=e[p],T=t[p],w=Math.floor(T/4),E=T%4,D="".concat(o,"Texel").concat(w),R="".concat(o,"Texel").concat(w+1),G="".concat(o,"Fetched_").concat(p);if(_.size===1)g.push("  float ".concat(G," = ").concat(D,".").concat(Dn[E],";"));else if(_.size===4&&E===0)g.push("  vec4 ".concat(G," = ").concat(D,";"));else{var C=E+_.size;if(C<=4){var S="vec".concat(_.size),F=Dn.slice(E,C).join("");g.push("  ".concat(S," ").concat(G," = ").concat(D,".").concat(F,";"))}else{var z=_.size===4?"vec4":"vec".concat(_.size),P=Dn.slice(E).map(function(N){return"".concat(D,".").concat(N)}),A=Dn.slice(0,C-4).map(function(N){return"".concat(R,".").concat(N)}),k=[].concat(ce(P),ce(A)).join(", ");g.push("  ".concat(z," ").concat(G," = ").concat(z,"(").concat(k,");"))}}b.push("  ".concat(h).concat(p," = ").concat(G,";"))},f=0,x=s;f<x.length;f++)m();return{fetchCode:g.join(`
`),varyingAssignments:b.join(`
`)}}function pa(r,n,t){if(!(!n||t.type==="sampler2D"))switch(t.type){case"float":r.uniform1f(n,t.value);break;case"int":case"bool":r.uniform1i(n,t.value);break;case"vec2":r.uniform2fv(n,t.value);break;case"vec3":r.uniform3fv(n,t.value);break;case"vec4":r.uniform4fv(n,t.value);break;case"mat3":r.uniformMatrix3fv(n,!1,t.value);break;case"mat4":r.uniformMatrix4fv(n,!1,t.value);break}}var md=I(I(I(I(I(I(I(I({},WebGL2RenderingContext.BOOL,1),WebGL2RenderingContext.BYTE,1),WebGL2RenderingContext.UNSIGNED_BYTE,1),WebGL2RenderingContext.SHORT,2),WebGL2RenderingContext.UNSIGNED_SHORT,2),WebGL2RenderingContext.INT,4),WebGL2RenderingContext.UNSIGNED_INT,4),WebGL2RenderingContext.FLOAT,4);function Cn(r){var n=r.match(/^(#version[^\n]*\n)/);return n?n[1]+`#define PICKING_MODE
`+r.slice(n[1].length):`#define PICKING_MODE
`+r}var mt=(function(){function r(n,t,e){me(this,r),I(this,"floats",new Float32Array),I(this,"ints",new Uint32Array),I(this,"constantArray",new Float32Array),I(this,"capacity",0),I(this,"verticesCount",0),I(this,"bufferGeneration",0),I(this,"uploadedGeneration",new Map),I(this,"constantBufferGeneration",0),I(this,"uploadedConstantGeneration",new Map),I(this,"renderOffset",0),I(this,"renderCount",-1),I(this,"debugStats",{drawCalls:0,verticesDrawn:0,bufferUploadBytes:0}),I(this,"shadersLogged",!1),I(this,"pickProgram",null);var a=this.getDefinition();if(this.VERTICES=a.VERTICES,this.VERTEX_SHADER_SOURCE=a.VERTEX_SHADER_SOURCE,this.FRAGMENT_SHADER_SOURCE=a.FRAGMENT_SHADER_SOURCE,this.UNIFORMS=a.UNIFORMS,this.ATTRIBUTES=a.ATTRIBUTES,this.METHOD=a.METHOD,this.CONSTANT_ATTRIBUTES="CONSTANT_ATTRIBUTES"in a?a.CONSTANT_ATTRIBUTES:[],this.CONSTANT_DATA="CONSTANT_DATA"in a?a.CONSTANT_DATA:[],this.isInstanced="CONSTANT_ATTRIBUTES"in a,this.ATTRIBUTES_ITEMS_COUNT=br(this.ATTRIBUTES),this.STRIDE=this.VERTICES*this.ATTRIBUTES_ITEMS_COUNT,this.renderer=e,this.normalProgram=this.getProgramInfo("normal",n,a.VERTEX_SHADER_SOURCE,a.FRAGMENT_SHADER_SOURCE,null),this.pickProgram=this.getProgramInfo("pick",n,Cn(a.VERTEX_SHADER_SOURCE),Cn(a.FRAGMENT_SHADER_SOURCE),null),this.isInstanced){var i=br(this.CONSTANT_ATTRIBUTES);if(this.CONSTANT_DATA.length!==this.VERTICES)throw new Error("Program: error while getting constant data (expected ".concat(this.VERTICES," items, received ").concat(this.CONSTANT_DATA.length," instead)"));this.constantArray=new Float32Array(this.CONSTANT_DATA.length*i);for(var s=0;s<this.CONSTANT_DATA.length;s++){var o=this.CONSTANT_DATA[s];if(o.length!==i)throw new Error("Program: error while getting constant data (one vector has ".concat(o.length," items instead of ").concat(i,")"));for(var l=0;l<o.length;l++)this.constantArray[s*i+l]=o[l]}this.STRIDE=this.ATTRIBUTES_ITEMS_COUNT}}return be(r,[{key:"kill",value:function(){Ja(this.normalProgram),this.pickProgram&&Ja(this.pickProgram)}},{key:"resetDebugStats",value:function(){this.debugStats.drawCalls=0,this.debugStats.verticesDrawn=0,this.debugStats.bufferUploadBytes=0}},{key:"getProgramInfo",value:function(t,e,a,i,s){var o=e.createBuffer();if(o===null)throw new Error("Program: error while creating the WebGL buffer.");var l=da(e,a),u=ca(e,i),d=ha(e,[l,u]),c={};this.UNIFORMS.forEach(function(v){var b=e.getUniformLocation(d,v);b&&(c[v]=b)});var h={};this.ATTRIBUTES.forEach(function(v){h[v.name]=e.getAttribLocation(d,v.name)});var g;if(this.isInstanced&&(this.CONSTANT_ATTRIBUTES.forEach(function(v){h[v.name]=e.getAttribLocation(d,v.name)}),g=e.createBuffer(),g===null))throw new Error("Program: error while creating the WebGL constant buffer.");return{name:t,program:d,gl:e,frameBuffer:s,buffer:o,constantBuffer:g||{},uniformLocations:c,attributeLocations:h,isPicking:t==="pick",vertexShader:l,fragmentShader:u}}},{key:"bindProgram",value:function(t){var e=this,a=0,i=t.gl,s=t.buffer;if(this.isInstanced){if(i.bindBuffer(i.ARRAY_BUFFER,t.constantBuffer),a=0,this.CONSTANT_ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a,!1)}),this.uploadedConstantGeneration.get(t.constantBuffer)!==this.constantBufferGeneration){var l;i.bufferData(i.ARRAY_BUFFER,this.constantArray,i.STATIC_DRAW),this.uploadedConstantGeneration.set(t.constantBuffer,this.constantBufferGeneration),(l=this.renderer)!==null&&l!==void 0&&l.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.constantArray.byteLength)}if(i.bindBuffer(i.ARRAY_BUFFER,t.buffer),a=this.renderOffset*this.ATTRIBUTES_ITEMS_COUNT*Float32Array.BYTES_PER_ELEMENT,this.ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a,!0)}),this.uploadedGeneration.get(s)!==this.bufferGeneration){var u;i.bufferData(i.ARRAY_BUFFER,this.floats,i.DYNAMIC_DRAW),this.uploadedGeneration.set(s,this.bufferGeneration),(u=this.renderer)!==null&&u!==void 0&&u.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.floats.byteLength)}}else if(i.bindBuffer(i.ARRAY_BUFFER,s),a=0,this.ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a)}),this.uploadedGeneration.get(s)!==this.bufferGeneration){var o;i.bufferData(i.ARRAY_BUFFER,this.floats,i.DYNAMIC_DRAW),this.uploadedGeneration.set(s,this.bufferGeneration),(o=this.renderer)!==null&&o!==void 0&&o.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.floats.byteLength)}i.bindBuffer(i.ARRAY_BUFFER,null)}},{key:"unbindProgram",value:function(t){var e=this;this.isInstanced?(this.CONSTANT_ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t,!1)}),this.ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t,!0)})):this.ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t)})}},{key:"bindAttribute",value:function(t,e,a,i){var s=md[t.type];if(typeof s!="number")throw new Error('Program.bind: yet unsupported attribute type "'.concat(t.type,'"'));var o=e.attributeLocations[t.name],l=e.gl;if(o!==-1){l.enableVertexAttribArray(o);var u=this.isInstanced?(i?this.ATTRIBUTES_ITEMS_COUNT:br(this.CONSTANT_ATTRIBUTES))*Float32Array.BYTES_PER_ELEMENT:this.ATTRIBUTES_ITEMS_COUNT*Float32Array.BYTES_PER_ELEMENT;l.vertexAttribPointer(o,t.size,t.type,t.normalized||!1,u,a),this.isInstanced&&i&&l.vertexAttribDivisor(o,1)}return t.size*s}},{key:"unbindAttribute",value:function(t,e,a){var i=e.attributeLocations[t.name],s=e.gl;i!==-1&&(s.disableVertexAttribArray(i),this.isInstanced&&a&&s.vertexAttribDivisor(i,0))}},{key:"reallocate",value:function(t){t!==this.capacity&&(this.capacity=t,this.verticesCount=this.VERTICES*t,this.floats=new Float32Array(this.isInstanced?this.capacity*this.ATTRIBUTES_ITEMS_COUNT:this.verticesCount*this.ATTRIBUTES_ITEMS_COUNT),this.ints=new Uint32Array(this.floats.buffer),this.invalidateBuffers())}},{key:"invalidateBuffers",value:function(){this.bufferGeneration++,this.constantBufferGeneration++}},{key:"hasNothingToRender",value:function(){return this.verticesCount===0}},{key:"setTypedUniform",value:function(t,e){var a;pa(e.gl,(a=e.uniformLocations[t.name])!==null&&a!==void 0?a:null,t)}},{key:"renderProgram",value:function(t,e){var a=e.gl,i=e.program,s=e.isPicking;s?a.disable(a.BLEND):a.enable(a.BLEND),a.useProgram(i),this.setUniforms(t,e),this.drawWebGL(this.METHOD,e)}},{key:"render",value:function(t,e,a){var i;if(!this.shadersLogged&&(i=this.renderer)!==null&&i!==void 0&&i.getSetting("DEBUG_logShaders")&&(this.shadersLogged=!0,console.log("[sigma] DEBUG_logShaders: ".concat(this.constructor.name),{normal:{vertexShaderSource:this.VERTEX_SHADER_SOURCE,fragmentShaderSource:this.FRAGMENT_SHADER_SOURCE},pick:{vertexShaderSource:Cn(this.VERTEX_SHADER_SOURCE),fragmentShaderSource:Cn(this.FRAGMENT_SHADER_SOURCE)}})),!this.hasNothingToRender()){this.renderOffset=e??0,this.renderCount=a??-1;var s=this.normalProgram.gl;if(s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,t.width*t.pixelRatio,t.height*t.pixelRatio),this.bindProgram(this.normalProgram),this.renderProgram(t,this.normalProgram),this.unbindProgram(this.normalProgram),this.pickProgram&&t.pickingFrameBuffer){var o=Math.ceil(t.width*t.pixelRatio/t.downSizingRatio),l=Math.ceil(t.height*t.pixelRatio/t.downSizingRatio);s.bindFramebuffer(s.FRAMEBUFFER,t.pickingFrameBuffer),s.viewport(0,0,o,l),this.bindProgram(this.pickProgram),this.renderProgram(t,this.pickProgram),this.unbindProgram(this.pickProgram),s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,t.width*t.pixelRatio,t.height*t.pixelRatio)}}}},{key:"drawWebGL",value:function(t,e){var a,i=e.gl,s=this.renderCount>=0?this.renderCount:this.capacity;(a=this.renderer)!==null&&a!==void 0&&a.getSetting("DEBUG_logRenderStats")&&(this.debugStats.drawCalls++,this.debugStats.verticesDrawn+=s*this.VERTICES),this.isInstanced?i.drawArraysInstanced(t,0,this.VERTICES,s):i.drawArrays(t,this.renderOffset*this.VERTICES,s*this.VERTICES)}}])})(),wt=2,ma=7,bd={below:0,above:1,left:2,right:3};function yd(){var r=`#version 300 es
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

`.concat(dt,`
`).concat(Lt,`
`).concat(Zt,`
`).concat(qo,`
`).concat($o,`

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
  float gap = `).concat(wt.toFixed(1),` * zoomScale * u_pixelRatio;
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
`);return r}var xd=`#version 300 es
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
`;function _d(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:xn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=yd(),c=xd,h=(function(g){function v(){var b;me(this,v);for(var m=arguments.length,f=new Array(m),x=0;x<m;x++)f[x]=arguments[x];return b=Ie(this,v,[].concat(f)),I(b,"totalCount",0),I(b,"bufferCapacity",0),b}return Fe(v,g),be(v,[{key:"getDefinition",value:function(){var m=WebGL2RenderingContext,f=m.FLOAT,x=m.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:c,METHOD:x,UNIFORMS:["u_matrix","u_resolution","u_labelPixelSnapping","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_atlasTexture"],ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:f},{name:"a_atlasRect",size:4,type:f},{name:"a_attachmentSize",size:2,type:f},{name:"a_positionMode",size:1,type:f},{name:"a_attachmentPlacement",size:1,type:f},{name:"a_labelWidth",size:1,type:f},{name:"a_labelHeight",size:1,type:f},{name:"a_textHeight",size:1,type:f},{name:"a_labelAngle",size:1,type:f}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:f}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processAttachment",value:function(m,f){var x=this.floats,y=m*this.STRIDE;x[y++]=f.nodeIndex,x[y++]=f.atlasX,x[y++]=f.atlasY,x[y++]=f.atlasW,x[y++]=f.atlasH,x[y++]=f.attachWidth,x[y++]=f.attachHeight,x[y++]=f.positionMode,x[y++]=f.attachmentPlacement,x[y++]=f.labelWidth,x[y++]=f.labelHeight,x[y++]=f.textHeight,x[y++]=f.labelAngle}},{key:"setUniforms",value:function(m,f){var x=f.gl,y=f.uniformLocations;x.uniformMatrix3fv(y.u_matrix,!1,m.matrix),x.uniform2f(y.u_resolution,m.width*m.pixelRatio,m.height*m.pixelRatio),x.uniform1f(y.u_labelPixelSnapping,m.labelPixelSnapping),x.uniform1f(y.u_sizeRatio,m.sizeRatio),x.uniform1f(y.u_correctionRatio,m.correctionRatio),x.uniform1f(y.u_cameraAngle,m.cameraAngle),x.uniform1f(y.u_pixelRatio,m.pixelRatio),x.uniform1f(y.u_labelMargin,v.labelMargin),x.uniform1f(y.u_zoomLabelSizeRatio,1/u(m.zoomRatio)),x.uniform1i(y.u_nodeDataTexture,m.nodeDataTextureUnit),x.uniform1i(y.u_nodeDataTextureWidth,m.nodeDataTextureWidth),x.uniform1i(y.u_nodeFrameTexture,m.nodeFrameTextureUnit),x.uniform1i(y.u_nodeFrameTextureWidth,m.nodeFrameTextureWidth),x.uniform1i(y.u_atlasTexture,ma)}},{key:"reallocateAttachments",value:function(m){this.totalCount=m,m>this.bufferCapacity&&(this.bufferCapacity=Math.max(m,Math.ceil(this.bufferCapacity*1.5)||10),Pe(v,"reallocate",this)([this.bufferCapacity]))}},{key:"hasNothingToRender",value:function(){return this.totalCount===0}},{key:"drawWebGL",value:function(m,f){var x=f.gl;this.totalCount!==0&&x.drawArraysInstanced(m,0,this.VERTICES,this.totalCount)}}])})(mt);return I(h,"labelMargin",l),new h(r,n,t)}var vt=5;function ir(r,n){return[].concat(ce(n),ce(r.map(function(t){var e;return{attributes:(e=t.attributes)!==null&&e!==void 0?e:[]}})))}function Qt(r,n){var t=Ke(ir(r,n)),e=new Set(r.flatMap(function(u){var d;return(d=u.attributes)!==null&&d!==void 0?d:[]}).map(function(u){return u.name.replace(/^a_/,"")})),a={},i={},s=$(e),o;try{for(s.s();!(o=s.n()).done;){var l=o.value;a[l]=t.offsets[l],i[l]=t.specs[l]}}catch(u){s.e(u)}finally{s.f()}return K(K({},t),{},{offsets:a,specs:i})}function Td(r,n){var t=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_pickingPadding","u_nodeDataTexture","u_layerAttributeTexture"]),e=new Set,a=r.flatMap(function(g){return g.uniforms}).filter(function(g){return t.has(g.name)||e.has(g.name)?!1:(e.add(g.name),!0)}).map(function(g){return"uniform ".concat(g.type," ").concat(g.name,";")}).join(`
`),i=n.flatMap(function(g){return g.uniforms}).filter(function(g){return t.has(g.name)||e.has(g.name)?!1:(e.add(g.name),!0)}).map(function(g){return"uniform ".concat(g.type," ").concat(g.name,";")}).join(`
`),s=ir(r,n),o=new Set,l=s.flatMap(function(g){return g.attributes}).filter(function(g){var v=g.name.replace(/^a_/,"");return o.has(v)?!1:(o.add(v),!0)}).map(function(g){var v=g.name.replace(/^a_/,""),b=g.size===1?"float":"vec".concat(g.size);return"out ".concat(b," v_").concat(v,";")}).join(`
`),u=Ht(Ke(s),{varPrefix:"layer",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),d=u.fetchCode,c=u.varyingAssignments,h=`#version 300 es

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
`).concat(dt,`
`).concat(Lt,`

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
`);return h}function Sd(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:!0,a=n.map(function(v,b){var m="layer_".concat(v.name),f=[].concat(ce(v.attributes.map(function(x){return"v_".concat(x.name.replace(/^a_/,""))})),ce(v.uniforms.map(function(x){return x.name}))).join(", ");return"  // Layer ".concat(b+1,": ").concat(v.name,`
  color = blendOver(color, `).concat(m,"(").concat(f,"));")}).join(`

`),i=new Set(["u_correctionRatio"]),s=new Set,o=r.flatMap(function(v){return v.uniforms}).filter(function(v){return i.has(v.name)||s.has(v.name)?!1:(s.add(v.name),!0)}).map(function(v){return"uniform ".concat(v.type," ").concat(v.name,";")}).join(`
`),l=n.flatMap(function(v){return v.uniforms}).filter(function(v){return i.has(v.name)||s.has(v.name)?!1:(s.add(v.name),!0)}).map(function(v){return"uniform ".concat(v.type," ").concat(v.name,";")}).join(`
`),u=new Set,d=ir(r,n).flatMap(function(v){return v.attributes}).filter(function(v){var b=v.name.replace(/^a_/,"");return u.has(b)?!1:(u.add(b),!0)}).map(function(v){var b=v.name.replace(/^a_/,""),m=v.size===1?"float":"vec".concat(v.size);return"in ".concat(m," v_").concat(b,";")}).join(`
`),c=fa(r),h=sd(r,t),g=`#version 300 es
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
`);return g}function Ed(r,n){var t=new Set;return t.add("u_matrix"),t.add("u_sizeRatio"),t.add("u_correctionRatio"),t.add("u_cameraAngle"),t.add("u_pickingPadding"),t.add("u_nodeDataTexture"),t.add("u_nodeDataTextureWidth"),t.add("u_layerAttributeTexture"),t.add("u_layerAttributeTextureWidth"),t.add("u_layerAttributeTexelsPerNode"),r.forEach(function(e){e.uniforms.forEach(function(a){return t.add(a.name)})}),n.forEach(function(e){e.uniforms.forEach(function(a){return t.add(a.name)})}),Array.from(t)}function wd(r){var n=WebGL2RenderingContext,t=n.UNSIGNED_BYTE,e=n.FLOAT;return[{name:"a_nodeIndex",size:1,type:e},{name:"a_id",size:4,type:t,normalized:!0},{name:"a_opacity",size:1,type:e}]}function ni(r){var n=r.shapes,t=r.layers,e=r.shapeGlobalIds,a=r.antialias,i=a===void 0?!0:a;return{vertexShader:Td(n,t),fragmentShader:Sd(n,t,e,i),uniforms:Ed(n,t),attributes:wd()}}function Yo(r,n,t){var e=Qt(r,n),a=e.specs;return Object.keys(a).map(function(i){return"flat ".concat(t," ").concat(a[i].size===1?"float":"vec".concat(a[i].size)," v_").concat(i,";")}).join(`
`)}function Ad(r){var n,t,e=r.shapes,a=r.layers,i=r.shapeGlobalIds,s=Ht(Qt(e,a),{varPrefix:"nodeAttr",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),o=e.length===1?"float inradiusFactor = ".concat(Re((n=e[0].inradiusFactor)!==null&&n!==void 0?n:1),";"):"float inradiusFactor = ".concat(Re((t=e[0].inradiusFactor)!==null&&t!==void 0?t:1),`;
  switch (int(shapeId)) {
`).concat(e.map(function(u,d){var c,h=i?i[d]:d;return"    case ".concat(h,": inradiusFactor = ").concat(Re((c=u.inradiusFactor)!==null&&c!==void 0?c:1),"; break;")}).join(`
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
`.concat(Yo(e,a,"out"),`

`).concat(dt,`
`).concat(Lt,`
`).concat(Zt,`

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

  `).concat(Ho,`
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
`);return l}function Rd(r){var n=r.shapes,t=r.layers,e=r.shapeGlobalIds,a=fa(n),i=_n(n).map(function(h){return"uniform ".concat(h.type," ").concat(h.name,";")}).join(`
`),s=function(g){return tr(g,"nodeUV","1.0")},o;if(n.length===1)o="float nodeSdfNormalized = ".concat(s(n[0]),";");else{var l=n.map(function(h,g){var v=e?e[g]:g;return"    case ".concat(v,": nodeSdfNormalized = ").concat(s(h),"; break;")}).join(`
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
`.concat(Yo(n,t,"in"),`

uniform float u_cameraAngle;
`).concat(i,`

layout(location = 0) out vec4 fragColor;
layout(location = 1) out vec4 fragPicking;

`).concat(a,`
`).concat(ld,`
`).concat(ud,`
`).concat(dd,`
`).concat(cd,`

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
`);return c}function Dd(r){var n=["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_labelPixelSnapping","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode"],t=$(_n(r)),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.includes(a.name)||n.push(a.name)}}catch(i){t.e(i)}finally{t.f()}return n}function Cd(r){return{vertexShader:Ad(r),fragmentShader:Rd(r),uniforms:Dd(r.shapes)}}function kd(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=e.shapes,u=e.layers,d=e.getAttributeTexture,c=e.shapeGlobalIds;if(l.length===0)throw new Error("createBackdropProgram: at least one shape must be provided in 'shapes'");var h=(a=o.margin)!==null&&a!==void 0?a:5,g=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},v={shapes:l,layers:u,shapeGlobalIds:c},b=Cd(v),m=(function(f){function x(){var y;me(this,x);for(var p=arguments.length,_=new Array(p),T=0;T<p;T++)_[T]=arguments[T];return y=Ie(this,x,[].concat(_)),I(y,"totalBackdropCount",0),I(y,"bufferCapacity",0),y}return Fe(x,f),be(x,[{key:"getDefinition",value:function(){var p=WebGL2RenderingContext,_=p.FLOAT,T=p.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:b.vertexShader,FRAGMENT_SHADER_SOURCE:b.fragmentShader,METHOD:T,UNIFORMS:b.uniforms,ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:_},{name:"a_labelWidth",size:1,type:_},{name:"a_labelHeight",size:1,type:_},{name:"a_textHeight",size:1,type:_},{name:"a_positionMode",size:1,type:_},{name:"a_labelAngle",size:1,type:_},{name:"a_backdropColor",size:4,type:_},{name:"a_backdropShadowColor",size:4,type:_},{name:"a_backdropShadowBlur",size:1,type:_},{name:"a_backdropPadding",size:1,type:_},{name:"a_backdropBorderColor",size:4,type:_},{name:"a_backdropExtra",size:4,type:_},{name:"a_labelBoxOffset",size:2,type:_}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:_}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processBackdrop",value:function(p,_){var T=this.floats,w=this.STRIDE,E=p*w;T[E++]=_.nodeIndex,T[E++]=_.labelWidth,T[E++]=_.labelHeight,T[E++]=_.textHeight,T[E++]=fn[_.position],T[E++]=_.labelAngle,T[E++]=_.backdropColor[0],T[E++]=_.backdropColor[1],T[E++]=_.backdropColor[2],T[E++]=_.backdropColor[3],T[E++]=_.backdropShadowColor[0],T[E++]=_.backdropShadowColor[1],T[E++]=_.backdropShadowColor[2],T[E++]=_.backdropShadowColor[3],T[E++]=_.backdropShadowBlur,T[E++]=_.backdropPadding,T[E++]=_.backdropBorderColor[0],T[E++]=_.backdropBorderColor[1],T[E++]=_.backdropBorderColor[2],T[E++]=_.backdropBorderColor[3],T[E++]=_.backdropBorderWidth,T[E++]=_.backdropCornerRadius,T[E++]=_.backdropLabelPadding,T[E++]=_.backdropArea,T[E++]=_.labelBoxOffset[0],T[E++]=_.labelBoxOffset[1]}},{key:"setUniforms",value:function(p,_){var T=_.gl,w=_.uniformLocations;T.uniformMatrix3fv(w.u_matrix,!1,p.matrix),T.uniform1f(w.u_sizeRatio,p.sizeRatio),T.uniform1f(w.u_correctionRatio,p.correctionRatio),T.uniform1f(w.u_cameraAngle,p.cameraAngle),T.uniform2f(w.u_resolution,p.width*p.pixelRatio,p.height*p.pixelRatio),T.uniform1f(w.u_pixelRatio,p.pixelRatio),T.uniform1f(w.u_labelMargin,x.labelMargin),T.uniform1f(w.u_zoomLabelSizeRatio,1/g(p.zoomRatio)),T.uniform1f(w.u_labelPixelSnapping,p.labelPixelSnapping),T.uniform1i(w.u_nodeDataTexture,p.nodeDataTextureUnit),T.uniform1i(w.u_nodeDataTextureWidth,p.nodeDataTextureWidth),T.uniform1i(w.u_nodeFrameTexture,p.nodeFrameTextureUnit),T.uniform1i(w.u_nodeFrameTextureWidth,p.nodeFrameTextureWidth);var E=d();w.u_layerAttributeTexture&&E&&(E.bind(vt),T.uniform1i(w.u_layerAttributeTexture,vt),T.uniform1i(w.u_layerAttributeTextureWidth,E.getTextureWidth()),T.uniform1i(w.u_layerAttributeTexelsPerNode,E.getTexelsPerItem()));var D=$(_n(l)),R;try{for(D.s();!(R=D.n()).done;){var G=R.value;this.setTypedUniform(G,_)}}catch(C){D.e(C)}finally{D.f()}}},{key:"hasNothingToRender",value:function(){return this.totalBackdropCount===0}},{key:"drawWebGL",value:function(p,_){var T=_.gl;this.totalBackdropCount!==0&&(this.isInstanced?T.drawArraysInstanced(p,0,this.VERTICES,this.totalBackdropCount):T.drawArrays(p,0,this.totalBackdropCount*this.VERTICES))}},{key:"reallocate",value:function(p){this.totalBackdropCount=p,p>this.bufferCapacity&&(this.bufferCapacity=Math.max(p,Math.ceil(this.bufferCapacity*1.5)||10),Pe(x,"reallocate",this)([this.bufferCapacity]))}}])})(mt);return I(m,"labelMargin",h),new m(r,n,t)}var Ko=(function(r){function n(){var t;me(this,n);for(var e=arguments.length,a=new Array(e),i=0;i<e;i++)a[i]=arguments[i];return t=Ie(this,n,[].concat(a)),I(t,"totalCharacterCount",0),I(t,"bufferCapacity",0),t}return Fe(n,r),be(n,[{key:"processLabel",value:function(e,a,i){if(i.hidden||!i.text)return 0;for(var s=i.text,o=s.length,l=0;l<o;l++){var u=s[l];this.processCharacter(a+l,i,u,l)}return o}},{key:"hasNothingToRender",value:function(){return this.totalCharacterCount===0}},{key:"drawWebGL",value:function(e,a){var i=a.gl;this.totalCharacterCount!==0&&(this.isInstanced?i.drawArraysInstanced(e,0,this.VERTICES,this.totalCharacterCount):i.drawArrays(e,0,this.totalCharacterCount*this.VERTICES))}},{key:"reallocate",value:function(e){this.totalCharacterCount=e,e>this.bufferCapacity&&(this.bufferCapacity=Math.max(e,Math.ceil(this.bufferCapacity*1.5)||1e3),Pe(n,"reallocate",this)([this.bufferCapacity]))}}])})(mt);function Ld(){var r=`#version 300 es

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

`.concat(dt,`
`).concat(Lt,`
`).concat(Zt,`
`).concat(qo,`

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

  `).concat(Ho,`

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
`);return r}var Pd=`#version 300 es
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
`;function Id(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:xn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=Ld(),c=(function(h){function g(){var v;me(this,g);for(var b=arguments.length,m=new Array(b),f=0;f<b;f++)m[f]=arguments[f];return v=Ie(this,g,[].concat(m)),I(v,"totalCount",0),I(v,"bufferCapacity",0),v}return Fe(g,h),be(g,[{key:"getDefinition",value:function(){var b=WebGL2RenderingContext,m=b.FLOAT,f=b.UNSIGNED_BYTE,x=b.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:Pd,METHOD:x,UNIFORMS:["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_labelPixelSnapping","u_pickingPadding","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth"],ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:m},{name:"a_id",size:4,type:f,normalized:!0},{name:"a_color",size:4,type:f,normalized:!0},{name:"a_labelWidth",size:1,type:m},{name:"a_labelHeight",size:1,type:m},{name:"a_textHeight",size:1,type:m},{name:"a_positionMode",size:1,type:m},{name:"a_labelAngle",size:1,type:m},{name:"a_padding",size:1,type:m}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:m}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processLabelBackground",value:function(b,m){var f=this.floats,x=this.ints,y=b*this.STRIDE;f[y++]=m.nodeIndex,x[y++]=m.id,f[y++]=m.color,f[y++]=m.labelWidth,f[y++]=m.labelHeight,f[y++]=m.textHeight,f[y++]=m.positionMode,f[y++]=m.labelAngle,f[y++]=m.padding}},{key:"setUniforms",value:function(b,m){var f=m.gl,x=m.uniformLocations;f.uniformMatrix3fv(x.u_matrix,!1,b.matrix),f.uniform1f(x.u_sizeRatio,b.sizeRatio),f.uniform1f(x.u_correctionRatio,b.correctionRatio),f.uniform1f(x.u_cameraAngle,b.cameraAngle),f.uniform2f(x.u_resolution,b.width*b.pixelRatio,b.height*b.pixelRatio),f.uniform1f(x.u_pixelRatio,b.pixelRatio),f.uniform1f(x.u_labelMargin,g.labelMargin),f.uniform1f(x.u_zoomLabelSizeRatio,1/u(b.zoomRatio)),f.uniform1f(x.u_labelPixelSnapping,b.labelPixelSnapping),f.uniform1f(x.u_pickingPadding,b.labelPickingPadding),f.uniform1i(x.u_nodeDataTexture,b.nodeDataTextureUnit),f.uniform1i(x.u_nodeDataTextureWidth,b.nodeDataTextureWidth),f.uniform1i(x.u_nodeFrameTexture,b.nodeFrameTextureUnit),f.uniform1i(x.u_nodeFrameTextureWidth,b.nodeFrameTextureWidth)}},{key:"hasNothingToRender",value:function(){return this.totalCount===0}},{key:"drawWebGL",value:function(b,m){var f=m.gl;this.totalCount!==0&&f.drawArraysInstanced(f.TRIANGLE_STRIP,0,this.VERTICES,this.totalCount)}},{key:"reallocate",value:function(b){this.totalCount=b,b>this.bufferCapacity&&(this.bufferCapacity=Math.max(b,Math.ceil(this.bufferCapacity*1.5)||10),Pe(g,"reallocate",this)([this.bufferCapacity]))}}])})(mt);return I(c,"labelMargin",l),new c(r,n,t)}var ot={fontSize:64,buffer:8,radius:24,cutoff:.25,maxTextureSize:2048,debounceTimeout:100},sn=2,gn=1e20;function Fd(r,n,t,e,a){var i=r+a*4,s=document.createElement("canvas");s.width=i,s.height=i;var o=s.getContext("2d",{willReadFrequently:!0});return o.font="".concat(e," ").concat(t," ").concat(r,"px ").concat(n),o.textBaseline="alphabetic",o.textAlign="left",o.fillStyle="black",{ctx:o,canvasSize:i,gridOuter:new Float64Array(i*i),gridInner:new Float64Array(i*i),f:new Float64Array(i),z:new Float64Array(i+1),v:new Uint16Array(i)}}function Nd(r,n,t,e,a){var i=r.ctx,s=r.canvasSize,o=i.measureText(n),l=o.width,u=o.actualBoundingBoxAscent,d=o.actualBoundingBoxDescent,c=o.actualBoundingBoxLeft,h=o.actualBoundingBoxRight,g=Math.ceil(u),v=Math.ceil(c),b=Math.max(0,Math.min(s-t,Math.ceil(c)+Math.ceil(h))),m=Math.min(s-t,g+Math.ceil(d)),f=b+2*t,x=m+2*t,y=Math.max(f*x,0),p=new Uint8ClampedArray(y),_={data:p,width:f,height:x,glyphWidth:b,glyphHeight:m,glyphTop:g,glyphLeft:v,glyphAdvance:l};if(b===0||m===0)return _;var T=r.gridInner,w=r.gridOuter;i.clearRect(t,t,b,m),i.fillText(n,t+v,t+g);var E=i.getImageData(t,t,b,m);w.fill(gn,0,y),T.fill(0,0,y);for(var D=0;D<m;D++)for(var R=0;R<b;R++){var G=E.data[4*(D*b+R)+3]/255;if(G!==0){var C=(D+t)*f+R+t;if(G===1)w[C]=0,T[C]=gn;else{var S=.5-G;w[C]=S>0?S*S:0,T[C]=S<0?S*S:0}}}ri(w,0,0,f,x,f,r.f,r.v,r.z),ri(T,t,t,b,m,f,r.f,r.v,r.z);for(var F=0;F<y;F++){var z=Math.sqrt(w[F])-Math.sqrt(T[F]);p[F]=Math.round(255-255*(z/e+a))}return _}function ri(r,n,t,e,a,i,s,o,l){for(var u=n;u<n+e;u++)ai(r,t*i+u,i,a,s,o,l);for(var d=t;d<t+a;d++)ai(r,d*i+n,1,e,s,o,l)}function ai(r,n,t,e,a,i,s){i[0]=0,s[0]=-gn,s[1]=gn,a[0]=r[n];for(var o=1,l=0,u=0;o<e;o++){a[o]=r[n+o*t];var d=o*o;do{var c=i[l];u=(a[o]-a[c]+d-c*c)/(o-c)/2}while(u<=s[l]&&--l>-1);l++,i[l]=o,s[l]=u,s[l+1]=gn}for(var h=0,g=0;h<e;h++){for(;s[g+1]<h;)g++;var v=i[g],b=h-v;r[n+h*t]=a[v]+b*b}}var $t=(function(r){function n(){var t,e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};return me(this,n),t=Ie(this,n),I(t,"fonts",new Map),I(t,"textures",[]),I(t,"cursor",{x:0,y:0,rowHeight:0,atlasIndex:0}),I(t,"pendingGlyphs",[]),I(t,"debounceTimer",null),t.options=K(K({},ot),e),t.canvas=document.createElement("canvas"),t.canvas.width=t.options.maxTextureSize,t.canvas.height=t.options.maxTextureSize,t.ctx=t.canvas.getContext("2d",{willReadFrequently:!0}),t.measureCanvas=document.createElement("canvas"),t.measureCtx=t.measureCanvas.getContext("2d"),t.textures.push(t.ctx.getImageData(0,0,1,1)),t}return Fe(n,r),be(n,[{key:"getFontKey",value:function(e){return"".concat(e.family,"-").concat(e.weight,"-").concat(e.style)}},{key:"registerFont",value:function(e){var a=this.getFontKey(e);if(this.fonts.has(a))return a;var i=Fd(this.options.fontSize,e.family,e.weight,e.style,this.options.buffer);return this.fonts.set(a,{descriptor:e,generator:i,glyphs:new Map}),a}},{key:"ensureGlyphs",value:function(e,a){var i=this.fonts.get(a);if(!i)throw new Error('Font "'.concat(a,'" is not registered. Call registerFont() first.'));var s=!1,o=$(e),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.codePointAt(0);d!==void 0&&(i.glyphs.has(d)||(this.pendingGlyphs.push({fontKey:a,charCode:d}),s=!0))}}catch(c){o.e(c)}finally{o.f()}s&&this.scheduleTextureGeneration()}},{key:"measureText",value:function(e,a){var i=this.fonts.get(a);if(!i)throw new Error('Font "'.concat(a,'" is not registered.'));var s=i.descriptor,o=s.family,l=s.weight,u=s.style;return this.measureCtx.font="".concat(u," ").concat(l," ").concat(this.options.fontSize,"px ").concat(o),this.measureCtx.measureText(e).width}},{key:"getGlyph",value:function(e,a){var i=this.fonts.get(a);if(i)return i.glyphs.get(e)}},{key:"getTextures",value:function(){return this.textures}},{key:"getFontCount",value:function(){return this.fonts.size}},{key:"getGlyphCount",value:function(){var e=0,a=$(this.fonts.values()),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;e+=s.glyphs.size}}catch(o){a.e(o)}finally{a.f()}return e}},{key:"hasPendingGlyphs",value:function(){return this.pendingGlyphs.length>0}},{key:"flush",value:function(){this.debounceTimer&&(clearTimeout(this.debounceTimer),this.debounceTimer=null),this.generateTextures()}},{key:"destroy",value:function(){this.debounceTimer&&clearTimeout(this.debounceTimer),this.fonts.clear(),this.textures=[],this.pendingGlyphs=[],this.removeAllListeners()}},{key:"scheduleTextureGeneration",value:function(){var e=this;this.debounceTimer===null&&(this.options.debounceTimeout===null?this.generateTextures():this.debounceTimer=setTimeout(function(){e.debounceTimer=null,e.generateTextures()},this.options.debounceTimeout))}},{key:"generateTextures",value:function(){if(this.pendingGlyphs.length!==0){var e=this.options,a=e.maxTextureSize,i=e.buffer,s=e.radius,o=e.cutoff,l=$(this.pendingGlyphs),u;try{for(l.s();!(u=l.n()).done;){var d=u.value,c=d.fontKey,h=d.charCode,g=this.fonts.get(c);if(!(!g||g.glyphs.has(h))){var v=String.fromCodePoint(h),b=Nd(g.generator,v,i,s,o),m=b.width,f=b.height;this.cursor.x+m+sn>a&&(this.cursor.x=0,this.cursor.y+=this.cursor.rowHeight+sn,this.cursor.rowHeight=0),this.cursor.y+f+sn>a&&(this.finalizeCurrentTexture(),this.cursor={x:0,y:0,rowHeight:0,atlasIndex:this.cursor.atlasIndex+1},this.ctx.clearRect(0,0,a,a));for(var x=b.data,y=new Uint8ClampedArray(m*f*4),p=0;p<x.length;p++){var _=p*4;y[_]=255,y[_+1]=255,y[_+2]=255,y[_+3]=x[p]}var T=new ImageData(y,m,f);this.ctx.putImageData(T,this.cursor.x,this.cursor.y);var w={charCode:h,width:b.glyphWidth,height:b.glyphHeight,bearingX:-b.glyphLeft-i,bearingY:b.glyphTop+i,advance:b.glyphAdvance,atlasX:this.cursor.x,atlasY:this.cursor.y,atlasWidth:m,atlasHeight:f,atlasIndex:this.cursor.atlasIndex};g.glyphs.set(h,w),this.cursor.x+=m+sn,this.cursor.rowHeight=Math.max(this.cursor.rowHeight,f)}}}catch(E){l.e(E)}finally{l.f()}this.finalizeCurrentTexture(),this.pendingGlyphs=[],this.emit(n.ATLAS_UPDATED_EVENT,{textures:this.textures,glyphCount:this.getGlyphCount()})}}},{key:"finalizeCurrentTexture",value:function(){var e=this.options.maxTextureSize,a=this.cursor.y>0||this.cursor.rowHeight>0,i=Math.min(e,Math.max(this.cursor.x,a?e:1)),s=Math.min(e,this.cursor.y+this.cursor.rowHeight+sn),o=this.ctx.getImageData(0,0,i,s);this.cursor.atlasIndex>=this.textures.length?this.textures.push(o):this.textures[this.cursor.atlasIndex]=o}}])})(Jr.EventEmitter);I($t,"ATLAS_UPDATED_EVENT","atlasUpdated");var Gd=ot.fontSize;function zd(){var r=`  // -------------------------------------------------------------------------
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
const float ATLAS_FONT_SIZE = `.concat(Re(Gd),`;

// ============================================================================
// Helper Functions
// ============================================================================

`).concat(dt,`
`).concat(Lt,`
`).concat(Zt,`
`).concat(Vo,`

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
`);return n}function Md(){var r=`#version 300 es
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
`;return r}function Wd(){return["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_atlasSize","u_atlas","u_gamma","u_sdfBuffer","u_pixelRatio","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_zoomLabelSizeRatio","u_labelPixelSnapping"]}function Bd(){return{vertexShader:zd(),fragmentShader:Md(),uniforms:Wd()}}function Od(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:xn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=Bd(),c=(function(h){function g(v,b,m){var f,x,y,p;if(me(this,g),p=Ie(this,g,[v,b,m]),I(p,"atlasTexture",null),I(p,"atlasNeedsUpdate",!1),I(p,"labelGlyphCache",new Map),p.atlasFontSize=ot.fontSize*Or(),p.atlasManager=new $t({fontSize:p.atlasFontSize}),p.gamma=.025,p.sdfBuffer=ot.cutoff,p.atlasTexture=v.createTexture(),!p.atlasTexture)throw new Error("NodeLabelProgram: failed to create atlas texture");v.bindTexture(v.TEXTURE_2D,p.atlasTexture),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_WRAP_S,v.CLAMP_TO_EDGE),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_WRAP_T,v.CLAMP_TO_EDGE),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_MIN_FILTER,v.LINEAR),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_MAG_FILTER,v.LINEAR),v.bindTexture(v.TEXTURE_2D,null),p.atlasManager.on($t.ATLAS_UPDATED_EVENT,function(){p.atlasNeedsUpdate=!0});var _={family:((f=o.font)===null||f===void 0?void 0:f.family)||"sans-serif",weight:((x=o.font)===null||x===void 0?void 0:x.weight)||"normal",style:((y=o.font)===null||y===void 0?void 0:y.style)||"normal"};return p.defaultFontKey=p.atlasManager.registerFont(_),p}return Fe(g,h),be(g,[{key:"getDefinition",value:function(){var b=WebGL2RenderingContext,m=b.FLOAT,f=b.UNSIGNED_BYTE,x=b.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d.vertexShader,FRAGMENT_SHADER_SOURCE:d.fragmentShader,METHOD:x,UNIFORMS:d.uniforms,ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:m},{name:"a_charOffset",size:2,type:m},{name:"a_charSize",size:2,type:m},{name:"a_texCoords",size:4,type:m},{name:"a_color",size:4,type:f,normalized:!0},{name:"a_margin",size:1,type:m},{name:"a_positionMode",size:1,type:m},{name:"a_labelWidth",size:1,type:m},{name:"a_labelHeight",size:1,type:m},{name:"a_verticalCenter",size:1,type:m},{name:"a_textHeight",size:1,type:m},{name:"a_labelAngle",size:1,type:m}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:m}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"prepareLabelGlyphs",value:function(b,m){if(m.hidden||!m.text){this.labelGlyphCache.delete(b);return}var f=m.text,x=m.fontKey||this.defaultFontKey;this.atlasManager.ensureGlyphs(f,x);var y=[],p=[],_=0,T=0,w=0,E=$(f),D;try{for(E.s();!(D=E.n()).done;){var R=D.value,G=R.codePointAt(0);if(G===void 0){y.push(void 0),p.push(_);continue}var C=this.atlasManager.getGlyph(G,x);y.push(C),p.push(_),C&&(_+=C.advance,T=Math.max(T,C.bearingY),w=Math.max(w,C.atlasHeight-C.bearingY))}}catch(S){E.e(S)}finally{E.f()}this.labelGlyphCache.set(b,{glyphs:y,xOffsets:p,totalWidth:_,totalHeight:T+w,verticalCenterOffset:(T-w)/2})}},{key:"processCharacter",value:function(b,m,f,x){var y=this.floats,p=this.STRIDE,_=b*p,T=this.labelGlyphCache.get(m.parentKey);if(!T||!T.glyphs[x]){for(var w=0;w<p;w++)y[_+w]=0;return}var E=T.glyphs[x],D=T.xOffsets[x],R=m.size/this.atlasFontSize,G=it(m.color),C=_;y[C++]=m.nodeIndex,y[C++]=(D+E.bearingX)*R,y[C++]=-E.bearingY*R,y[C++]=E.atlasWidth*R,y[C++]=E.atlasHeight*R,y[C++]=E.atlasX,y[C++]=E.atlasY,y[C++]=E.atlasWidth,y[C++]=E.atlasHeight,y[C++]=G,y[C++]=m.margin,y[C++]=fn[m.position],y[C++]=T.totalWidth*R,y[C++]=m.size,y[C++]=T.verticalCenterOffset*R,y[C++]=T.totalHeight*R,y[C++]=m.labelAngle}},{key:"processLabel",value:function(b,m,f){return this.prepareLabelGlyphs(b,f),Pe(g,"processLabel",this)([b,m,f])}},{key:"updateAtlasTexture",value:function(){if(this.atlasNeedsUpdate){var b=this.normalProgram.gl,m=this.atlasManager.getTextures();if(m.length!==0){var f=m[0];b.bindTexture(b.TEXTURE_2D,this.atlasTexture),b.texImage2D(b.TEXTURE_2D,0,b.RGBA,f.width,f.height,0,b.RGBA,b.UNSIGNED_BYTE,f.data),b.bindTexture(b.TEXTURE_2D,null),this.atlasNeedsUpdate=!1}}}},{key:"setUniforms",value:function(b,m){var f=m.gl,x=m.uniformLocations;f.uniformMatrix3fv(x.u_matrix,!1,b.matrix),f.uniform1f(x.u_sizeRatio,b.sizeRatio),f.uniform1f(x.u_correctionRatio,b.correctionRatio),f.uniform1f(x.u_cameraAngle,b.cameraAngle),f.uniform2f(x.u_resolution,b.width*b.pixelRatio,b.height*b.pixelRatio);var y=this.atlasManager.getTextures();y.length>0?f.uniform2f(x.u_atlasSize,y[0].width,y[0].height):f.uniform2f(x.u_atlasSize,1,1),f.activeTexture(f.TEXTURE0),f.bindTexture(f.TEXTURE_2D,this.atlasTexture),f.uniform1i(x.u_atlas,0),x.u_nodeDataTexture!==void 0&&f.uniform1i(x.u_nodeDataTexture,b.nodeDataTextureUnit),x.u_nodeDataTextureWidth!==void 0&&f.uniform1i(x.u_nodeDataTextureWidth,b.nodeDataTextureWidth),f.uniform1i(x.u_nodeFrameTexture,b.nodeFrameTextureUnit),f.uniform1i(x.u_nodeFrameTextureWidth,b.nodeFrameTextureWidth),f.uniform1f(x.u_gamma,this.gamma),f.uniform1f(x.u_sdfBuffer,this.sdfBuffer),f.uniform1f(x.u_pixelRatio,b.pixelRatio),f.uniform1f(x.u_zoomLabelSizeRatio,1/g.zoomToLabelSizeRatioFunction(b.zoomRatio)),f.uniform1f(x.u_labelPixelSnapping,b.labelPixelSnapping)}},{key:"renderProgram",value:function(b,m){this.updateAtlasTexture(),this.atlasManager.hasPendingGlyphs()&&(this.atlasManager.flush(),this.updateAtlasTexture()),Pe(g,"renderProgram",this)([b,m])}},{key:"registerFont",value:function(b){var m=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"normal",f=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"normal";return this.atlasManager.registerFont({family:b,weight:m,style:f})}},{key:"getAtlasManager",value:function(){return this.atlasManager}},{key:"measureLabel",value:function(b,m,f){var x=f||this.defaultFontKey;this.atlasManager.ensureGlyphs(b,x),this.atlasManager.hasPendingGlyphs()&&this.atlasManager.flush();var y=0,p=0,_=0,T=$(b),w;try{for(T.s();!(w=T.n()).done;){var E=w.value,D=E.codePointAt(0);if(D!==void 0){var R=this.atlasManager.getGlyph(D,x);R&&(y+=R.advance,p=Math.max(p,R.bearingY),_=Math.max(_,R.atlasHeight-R.bearingY))}}}catch(C){T.e(C)}finally{T.f()}var G=m/this.atlasFontSize;return{width:y*G,height:m,textHeight:(p+_)*G}}},{key:"ensureGlyphsReady",value:function(b,m){var f=m||this.defaultFontKey,x=$(b),y;try{for(x.s();!(y=x.n()).done;){var p=y.value;this.atlasManager.ensureGlyphs(p,f)}}catch(_){x.e(_)}finally{x.f()}this.atlasManager.flush()}},{key:"kill",value:function(){var b=this.normalProgram.gl;this.atlasTexture&&(b.deleteTexture(this.atlasTexture),this.atlasTexture=null),this.atlasManager.destroy(),this.labelGlyphCache.clear(),Pe(g,"kill",this)([])}}])})(Ko);return I(c,"labelMargin",l),I(c,"zoomToLabelSizeRatioFunction",u),new c(r,n,t)}var Ud=`#version 300 es
precision highp float;

in float v_edgeDist;

// R32F target: only the .r channel is stored.
out vec4 fragColor;

void main() {
  fragColor = vec4(v_edgeDist, 0.0, 0.0, 0.0);
}
`;function jd(r,n,t){var e=fa(r),a=_n(r).map(function(v){return"uniform ".concat(v.type," ").concat(v.name,";")}).join(`
`),i=fd(r,t),s=i.code,o=i.multiShape,l=Qt(r,n),u=Object.keys(l.specs).map(function(v){return"float v_".concat(v,";")}).join(`
`),d=Ht(l,{varPrefix:"nodeAttr",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),c=d.fetchCode,h=d.varyingAssignments,g=`#version 300 es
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

`).concat(dt,`
`).concat(Lt,`
`).concat(e,`
`).concat(s,`
`).concat(Vo,`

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
`);return g}var Zo=(function(){function r(n,t){me(this,r),I(this,"uniformLocations",{});var e=t.shapes,a=t.layers,i=t.shapeGlobalIds;if(e.length===0)throw new Error("NodeLabelFramePass: at least one shape must be provided");this.gl=n,this.shapeUniforms=_n(e),this.hasAttributeData=Object.keys(Qt(e,a).offsets).length>0,this.vertexShader=da(n,jd(e,a,i)),this.fragmentShader=ca(n,Ud),this.program=ha(n,[this.vertexShader,this.fragmentShader]);var s=["u_cameraAngle","u_nodeDataTexture","u_nodeDataTextureWidth","u_frameTextureWidth","u_frameTextureHeight","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode"].concat(ce(this.shapeUniforms.map(function(f){return f.name}))),o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;this.uniformLocations[u]=n.getUniformLocation(this.program,u)}}catch(f){o.e(f)}finally{o.f()}var d=r.FLOATS_PER_POINT*4;this.vao=n.createVertexArray(),this.buffer=n.createBuffer(),n.bindVertexArray(this.vao),n.bindBuffer(n.ARRAY_BUFFER,this.buffer);var c=$([["a_nodeIndex",0],["a_positionMode",4],["a_labelAngle",8]]),h;try{for(c.s();!(h=c.n()).done;){var g=Ee(h.value,2),v=g[0],b=g[1],m=n.getAttribLocation(this.program,v);m>=0&&(n.enableVertexAttribArray(m),n.vertexAttribPointer(m,1,n.FLOAT,!1,d,b))}}catch(f){c.e(f)}finally{c.f()}n.bindVertexArray(null)}return be(r,[{key:"run",value:function(t,e,a,i,s){if(e!==0){var o=this.gl;o.useProgram(this.program),o.bindVertexArray(this.vao),o.bindBuffer(o.ARRAY_BUFFER,this.buffer),o.bufferData(o.ARRAY_BUFFER,t.subarray(0,e*r.FLOATS_PER_POINT),o.DYNAMIC_DRAW);var l=this.uniformLocations;o.uniform1f(l.u_cameraAngle,i.cameraAngle),o.uniform1i(l.u_nodeDataTexture,i.nodeDataTextureUnit),o.uniform1i(l.u_nodeDataTextureWidth,i.nodeDataTextureWidth),o.uniform1f(l.u_frameTextureWidth,a.getTextureWidth()),o.uniform1f(l.u_frameTextureHeight,a.getTextureHeight()),this.hasAttributeData&&s&&(s.bind(vt),l.u_layerAttributeTexture&&o.uniform1i(l.u_layerAttributeTexture,vt),l.u_layerAttributeTextureWidth&&o.uniform1i(l.u_layerAttributeTextureWidth,s.getTextureWidth()),l.u_layerAttributeTexelsPerNode&&o.uniform1i(l.u_layerAttributeTexelsPerNode,s.getTexelsPerItem()));var u=$(this.shapeUniforms),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;pa(o,this.uniformLocations[c.name],c)}}catch(h){u.e(h)}finally{u.f()}a.bindAsRenderTarget(),o.disable(o.BLEND),o.disable(o.DEPTH_TEST),o.drawArrays(o.POINTS,0,e),o.bindFramebuffer(o.FRAMEBUFFER,null),o.bindVertexArray(null)}}},{key:"kill",value:function(){var t=this.gl;t.deleteProgram(this.program),t.deleteShader(this.vertexShader),t.deleteShader(this.fragmentShader),t.deleteBuffer(this.buffer),t.deleteVertexArray(this.vao)}}])})();I(Zo,"FLOATS_PER_POINT",3);function Hd(r,n,t,e,a){var i,s=e.label,o=s===void 0?{}:s,l=e.shapes;if(l.length===0)throw new Error("createNodeProgram: at least one shape must be provided in 'shapes'");var u={},d=[],c;l.forEach(function(w,E){var D=ad(w);E===0&&(c=D),u[w.name]=E,d[E]=On(D)});var h=ce(e.layers),g=ni({shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0,antialias:a}),v=Od(r,null,t,{label:o}),b=kd(r,null,t,{shapes:l,layers:h,getAttributeTexture:function(){return T.getAttributeTexture()},label:o,shapeGlobalIds:l.length>1?d:void 0}),m=Id(r,n,t,{label:o}),f=e.labelAttachments&&Object.keys(e.labelAttachments).length>0?_d(r,null,t,{label:o}):null,x=new Zo(r,{shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0}),y=ir(l,h),p=Ke(y),_=(i=(function(w){function E(D,R,G){var C;me(this,E),C=Ie(this,E,[D,R,G]),I(C,"layerLifecycles",new Map),I(C,"layersNeedingRegeneration",new Set),I(C,"attrDescriptors",[]),C._pickingBuffer=R;var S=_.layerTextures.get(D);S||(S=new nr(D,p),_.layerTextures.set(D,S)),C.layerAttributeTexture=S;var F=_.textureRefCounts.get(D)||0;_.textureRefCounts.set(D,F+1),C.packedAttributeData=new Float32Array(p.floatsPerItem),h.forEach(function(P,A){if(P.lifecycle){var k={gl:D,renderer:{refresh:function(){return G.refresh()}},getUniformLocation:function(V){return D.getUniformLocation(C.normalProgram.program,V)},requestShaderRegeneration:function(){C.layersNeedingRegeneration.add(A)},requestRefresh:function(){G.refresh()}},N=P.lifecycle(k);C.layerLifecycles.set(A,N)}}),C.layerLifecycles.forEach(function(P){var A;(A=P.init)===null||A===void 0||A.call(P)});var z=new Map;return C.layerLifecycles.forEach(function(P,A){P.getAttributeData&&z.set(A,P)}),C.attrDescriptors=rr(y,p,z),C}return Fe(E,w),be(E,[{key:"getDefinition",value:function(){var R=WebGL2RenderingContext,G=R.FLOAT,C=R.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:g.vertexShader,FRAGMENT_SHADER_SOURCE:g.fragmentShader,METHOD:C,UNIFORMS:g.uniforms,ATTRIBUTES:g.attributes,CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:G}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"maybeRegenerateShaders",value:function(){var R=this;if(this.layersNeedingRegeneration.size!==0){h=h.map(function(A,k){if(R.layersNeedingRegeneration.has(k)){var N=R.layerLifecycles.get(k);if(N!=null&&N.regenerate){var M=N.regenerate();return K(K({},M),{},{lifecycle:A.lifecycle})}}return A}),this.layersNeedingRegeneration.clear(),g=ni({shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0,antialias:this.renderer.getSetting("antialiasNodes")});var G=this.normalProgram.gl,C=this.normalProgram,S=C.program,F=C.buffer,z=C.vertexShader,P=C.fragmentShader;G.deleteProgram(S),G.deleteBuffer(F),G.deleteShader(z),G.deleteShader(P),this.normalProgram=this.getProgramInfo("normal",G,g.vertexShader,g.fragmentShader,this._pickingBuffer)}}},{key:"getAttributeTexture",value:function(){return this.layerAttributeTexture}},{key:"uploadLayerTexture",value:function(){this.layerAttributeTexture.upload()}},{key:"process",value:function(R,G,C,S){var F=G*this.STRIDE;if(C.visibility==="hidden"){for(var z=F+this.STRIDE;F<z;F++)this.floats[F]=0;this.floats[G*this.STRIDE]=Xo;return}this.processVisibleItem(Vn(R),F,C,S)}},{key:"processVisibleItem",value:function(R,G,C,S){var F,z=this.floats,P=this.ints;if(z[G++]=S,P[G++]=R,z[G++]=(F=C.opacity)!==null&&F!==void 0?F:1,p.floatsPerItem!==0){var A=this.packedAttributeData;ar(this.attrDescriptors,C,A,C.color,this.layerLifecycles,0),this.layerAttributeTexture.updateAllAttributesAtRow(S,A)}}},{key:"setUniforms",value:function(R,G){var C=this,S=G.gl,F=G.uniformLocations;F.u_matrix&&S.uniformMatrix3fv(F.u_matrix,!1,R.matrix),F.u_sizeRatio&&S.uniform1f(F.u_sizeRatio,R.sizeRatio),F.u_correctionRatio&&S.uniform1f(F.u_correctionRatio,R.correctionRatio),F.u_pickingPadding&&S.uniform1f(F.u_pickingPadding,R.nodePickingPadding),F.u_cameraAngle&&S.uniform1f(F.u_cameraAngle,R.cameraAngle),F.u_nodeDataTexture&&S.uniform1i(F.u_nodeDataTexture,R.nodeDataTextureUnit),F.u_nodeDataTextureWidth&&S.uniform1i(F.u_nodeDataTextureWidth,R.nodeDataTextureWidth),F.u_layerAttributeTexture&&(this.layerAttributeTexture.bind(vt),S.uniform1i(F.u_layerAttributeTexture,vt)),F.u_layerAttributeTextureWidth&&S.uniform1i(F.u_layerAttributeTextureWidth,this.layerAttributeTexture.getTextureWidth()),F.u_layerAttributeTexelsPerNode&&S.uniform1i(F.u_layerAttributeTexelsPerNode,this.layerAttributeTexture.getTexelsPerItem()),l.forEach(function(z){z.uniforms.forEach(function(P){C.setTypedUniform(P,G)})}),h.forEach(function(z){z.uniforms.forEach(function(P){C.setTypedUniform(P,G)})})}},{key:"render",value:function(R,G,C){this.maybeRegenerateShaders(),Pe(E,"render",this)([R,G,C])}},{key:"renderProgram",value:function(R,G){var C=G.gl,S=G.program;C.useProgram(S),G===this.normalProgram&&this.layerLifecycles.forEach(function(F){var z;(z=F.beforeRender)===null||z===void 0||z.call(F)}),Pe(E,"renderProgram",this)([R,G])}},{key:"kill",value:function(){this.layerLifecycles.forEach(function(C){var S;(S=C.kill)===null||S===void 0||S.call(C)}),this.layerLifecycles.clear();var R=this.normalProgram.gl,G=(_.textureRefCounts.get(R)||1)-1;G<=0?(this.layerAttributeTexture.kill(),_.layerTextures.delete(R),_.textureRefCounts.delete(R)):_.textureRefCounts.set(R,G),Pe(E,"kill",this)([])}}])})(mt),I(i,"layerTextures",new WeakMap),I(i,"textureRefCounts",new WeakMap),i),T=new _(r,null,t);return{nodeProgram:T,labelProgram:v,backdropProgram:b,labelBackgroundProgram:m,attachmentProgram:f,framePass:x,shapeSlug:c,shapeNameToIndex:l.length>1?u:void 0,shapeGlobalIds:l.length>1?d:void 0}}var pt=6;function Tn(r){var n=r.offsets,t=r.specs,e=r.floatsPerItem,a=Object.keys(n);if(a.length===0||e===0)return{uniformDeclarations:"",uniformNames:[],vertexVaryingDeclarations:"",fragmentVaryingDeclarations:"",fetchCode:"",varyingAssignments:""};var i=`
uniform sampler2D u_edgeAttributeTexture;
uniform int u_edgeAttributeTextureWidth;
uniform int u_edgeAttributeTexelsPerEdge;`,s=["u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"],o=a.map(function(g){var v=t[g].size===1?"float":"vec".concat(t[g].size);return"".concat(v," v_").concat(g,";")}),l=o.map(function(g){return"out ".concat(g)}).join(`
`),u=o.map(function(g){return"in ".concat(g)}).join(`
`),d=Ht(r,{varPrefix:"attr",baseTexelExpr:"edgeIdx * u_edgeAttributeTexelsPerEdge",textureWidthUniform:"u_edgeAttributeTextureWidth",textureSamplerUniform:"u_edgeAttributeTexture"}),c=d.fetchCode,h=d.varyingAssignments;return{uniformDeclarations:i,uniformNames:s,vertexVaryingDeclarations:l,fragmentVaryingDeclarations:u,fetchCode:c,varyingAssignments:h}}function $d(r){return`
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
`)}function Vd(r){return`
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
`)}function Qo(r){return`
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
`)}function qd(r){return`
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
`)}function Xd(r){return`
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
`)}function Yd(r){return`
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
`)}function Kd(r){return`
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
`)}function kn(r,n){var t=new RegExp("\\b(float|vec[234]|void|int|bool)\\s+".concat(n,"\\s*\\("));return t.test(r)}function Jo(r,n){var t=[];return kn(n,"path_".concat(r,"_length"))||t.push(qd(r)),kn(n,"path_".concat(r,"_closest_t"))||t.push(Xd(r)),kn(n,"path_".concat(r,"_distance"))||t.push(Yd(r)),kn(n,"path_".concat(r,"_t_at_distance"))||t.push(Kd(r)),t.length>0?`
// ============================================================================
// Auto-generated fallback functions (path only provided position)
// ============================================================================
`.concat(t.join(`
`)):""}function es(r){var n,t,e,a=r.paths,i=r.layers,s=(n=r.extremities)!==null&&n!==void 0?n:[];if(a.length===0)throw new Error("At least one path is required in 'paths'");if(i.length===0)throw new Error("At least one layer is required in 'layers'");var o=(t=r.defaultHead)!==null&&t!==void 0?t:"none",l=(e=r.defaultTail)!==null&&e!==void 0?e:"none";return{paths:a,extremities:s,layers:i,path:a[0],layer:i[0],defaultHead:o,defaultTail:l}}var ts=WebGL2RenderingContext,vn=ts.FLOAT,ii=ts.UNSIGNED_BYTE;function Zd(r,n,t){var e=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"]),a=new Set(e);return r.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),n.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),t.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),Array.from(a)}function ba(r){var n=new Set,t=[],e=$(r),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;n.has(i.name)||(n.add(i.name),t.push("// Path: ".concat(i.name)),t.push(i.glsl),t.push(Qo(i.name)),t.push(Jo(i.name,i.glsl)))}}catch(s){e.e(s)}finally{e.f()}return t.join(`

`)}function Qd(r){var n=[],t=$(r),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.push("// Extremity: ".concat(a.name)),n.push(a.glsl)}}catch(i){t.e(i)}finally{t.f()}return n.join(`

`)}var Jd=[{queryName:"queryPathPosition",pathFunc:"position",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathTangent",pathFunc:"tangent",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathNormal",pathFunc:"normal",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathLength",pathFunc:"length",returnType:"float",params:"vec2 source, vec2 target",args:"source, target"},{queryName:"queryPathClosestT",pathFunc:"closest_t",returnType:"float",params:"vec2 p, vec2 source, vec2 target",args:"p, source, target"}];function ec(r,n){var t=n.queryName,e=n.pathFunc,a=n.returnType,i=n.params,s=n.args;if(r.length===1)return"".concat(a," ").concat(t,"(int pathId, ").concat(i,`) {
  return path_`).concat(r[0].name,"_").concat(e,"(").concat(s,`);
}`);var o=r.map(function(l,u){return"    case ".concat(u,": return path_").concat(l.name,"_").concat(e,"(").concat(s,");")}).join(`
`);return"".concat(a," ").concat(t,"(int pathId, ").concat(i,`) {
  switch (pathId) {
`).concat(o,`
    default: return path_`).concat(r[0].name,"_").concat(e,"(").concat(s,`);
  }
}`)}function ya(r){return Jd.map(function(n){return ec(r,n)}).join(`

`)}function tc(r){if(r.length===1)return`float queryExtremitySDF(int extremityId, vec2 uv, float lengthRatio, float widthRatio) {
  return extremity_`.concat(r[0].name,`(uv, lengthRatio, widthRatio);
}`);var n=r.map(function(t,e){return"    case ".concat(e,": return extremity_").concat(t.name,"(uv, lengthRatio, widthRatio);")}).join(`
`);return`float queryExtremitySDF(int extremityId, vec2 uv, float lengthRatio, float widthRatio) {
  switch (extremityId) {
`.concat(n,`
    default: return extremity_`).concat(r[0].name,`(uv, lengthRatio, widthRatio);
  }
}`)}function nc(r){var n=[],t=$(r),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.push($d(a.name)),n.push(Vd(a.name))}}catch(o){t.e(o)}finally{t.f()}if(r.length===1)n.push(`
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

`)}function rc(r,n,t,e,a){var i=Ke([].concat(ce(r),ce(t))),s=Tn(i),o=Qt(e,a),l=Object.keys(o.offsets),u=function(w){var E=o.specs[w].size;return E===1?"float":"vec".concat(E)},d=l.map(function(T){return"".concat(u(T)," v_source_").concat(T,`;
`).concat(u(T)," v_target_").concat(T,";")}).join(`
`),c=Ht(o,{varPrefix:"srcNodeAttr",baseTexelExpr:"srcIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture",outputPrefix:"v_source_"}),h=Ht(o,{varPrefix:"tgtNodeAttr",baseTexelExpr:"tgtIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture",outputPrefix:"v_target_"}),g=l.map(function(T){return"".concat(u(T)," g_").concat(T,";")}).join(`
`),v=l.map(function(T){return"  g_".concat(T," = v_source_").concat(T,";")}).join(`
`),b=l.map(function(T){return"  g_".concat(T," = v_target_").concat(T,";")}).join(`
`),m=new Set,f=[],x=function(w){m.has(w.name)||(m.add(w.name),f.push("uniform ".concat(w.type," ").concat(w.name,";")))};r.forEach(function(T){return T.uniforms.forEach(x)}),n.forEach(function(T){return T.uniforms.forEach(x)});var y=n.map(function(T){return Re(T.widthFactor)}).join(", "),p=Math.max.apply(Math,ce(r.map(function(T){return T.minBodyLengthRatio||0}))),_=`#version 300 es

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
`).concat(dt,`
`).concat(Lt,`

// Shape SDFs for node boundary clamping
`).concat(id(),`
`).concat(od(new Set(l)),`

// Path functions
`).concat(ba(r),`
`).concat(ya(r),`
`).concat(nc(r),`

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
  float minBodyLengthRatio = `).concat(Re(p),`;

  // Thickness in WebGL units (needed to compute clamping margin and extremity lengths)
  float pixelsThickness = max(a_thickness, u_minEdgeThickness * u_sizeRatio);
  float webGLThickness = pixelsThickness * u_correctionRatio / u_sizeRatio;

  // SDF clamping: find where the edge body meets the node boundaries. Always
  // searched (ungated) so labels get a true boundary clamp; the body re-applies
  // its extremity gating in-shader.
`).concat(v,`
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
`);return _}var Ln=0,oi=1,Pn=2;function ac(r,n,t){var e=[];t&&(e.push([Ln,0,-1],[Ln,0,1]),e.push([Ln,1,-1],[Ln,1,1]));for(var a=0;a<=r;a++){var i=a/r;e.push([oi,i,-1],[oi,i,1])}return n&&(e.push([Pn,0,-1],[Pn,0,1]),e.push([Pn,1,-1],[Pn,1,1])),{data:e,attributes:[{name:"a_zone",size:1,type:vn},{name:"a_zoneT",size:1,type:vn},{name:"a_side",size:1,type:vn}],verticesPerEdge:e.length}}function ic(r,n,t,e){var a=Ke([].concat(ce(r),ce(t))),i=Tn(a),s=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding","u_nodeDataTexture"]),o=new Set,l=[],u=function(f){!s.has(f.name)&&!o.has(f.name)&&(o.add(f.name),l.push("uniform ".concat(f.type," ").concat(f.name,";")))};r.forEach(function(m){return m.uniforms.forEach(u)}),n.forEach(function(m){return m.uniforms.forEach(u)}),t.forEach(function(m){return m.uniforms.forEach(u)});var d=e.map(function(m){var f=m.size===1?"float":"vec".concat(m.size);return"in ".concat(f," ").concat(m.name,";")}).join(`
`),c=n.map(function(m){return Re(m.widthFactor)}).join(", "),h=Math.max.apply(Math,ce(r.map(function(m){return m.minBodyLengthRatio||0}))),g=t.some(function(m){return m.needsNodeColors}),v=r.some(function(m){return m.needsNodeSize}),b=`#version 300 es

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
`).concat(ba(r),`

// Path selector functions
`).concat(ya(r),`

// Node-data fetch helper (geometry texel of the two-texel node stride)
`).concat(dt,`
`).concat(g?hd:"",`
// Per-edge clamp from the frame-pass (tStart, tEnd, straightenFactor, pathLength)
`).concat(Zt,`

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
  float minBodyLengthRatio = `).concat(Re(h),`;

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
`);return b}function oc(r,n,t,e){var a=Ke([].concat(ce(r),ce(t))),i=Tn(a),s=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding"]),o=new Set,l=[],u=function(x){!s.has(x.name)&&!o.has(x.name)&&(o.add(x.name),l.push("uniform ".concat(x.type," ").concat(x.name,";")))};r.forEach(function(f){return f.uniforms.forEach(u)}),n.forEach(function(f){return f.uniforms.forEach(u)}),t.forEach(function(f){return f.uniforms.forEach(u)});var d=n.map(function(f){var x;return Re((x=f.baseRatio)!==null&&x!==void 0?x:.5)}).join(", "),c=function(x){var y,p;return n.length>1?"EXTREMITY_BASE_RATIOS[".concat(x,"]"):Re((y=(p=n[0])===null||p===void 0?void 0:p.baseRatio)!==null&&y!==void 0?y:.5)},h=n.some(function(f){return gt(f.length)?!0:f.length>0}),g=t.some(function(f){return f.needsNodeColors}),v=r.some(function(f){return f.needsNodeSize}),b=t.map(function(f,x){return"  // Layer ".concat(x+1,": ").concat(f.name,`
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
`).concat(ba(r),`

// Path selector functions
`).concat(ya(r),`

// All extremity functions
`).concat(Qd(n),`

// Extremity SDF selector (shared pool for head/tail)
`).concat(tc(n),`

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
`);return m}function sc(r,n,t){var e=gt(n.length)?!0:n.length>0,a=gt(t.length)?!0:t.length>0;if(r.generateConstantData){var i=r.generateConstantData();return{data:i.data,attributes:i.attributes,verticesPerEdge:i.verticesPerEdge}}return ac(r.segments,e,a)}function si(r){var n,t=es(r),e=t.paths,a=t.extremities,i=t.layers,s=(n=r.antialias)!==null&&n!==void 0?n:!0,o=new Map,l=new Map,u=new Map,d=$(e),c;try{for(d.s();!(c=d.n()).done;){var h=c.value,g=$(a),v;try{for(g.s();!(v=g.n()).done;){var b=v.value,m=$(a),f;try{for(m.s();!(f=m.n()).done;){var x=f.value,y="".concat(h.name,":").concat(b.name,":").concat(x.name),p=sc(h,b,x);o.set(y,p.verticesPerEdge),l.set(y,p.data);var _=$(p.attributes),T;try{for(_.s();!(T=_.n()).done;){var w=T.value;u.has(w.name)||u.set(w.name,w)}}catch(X){_.e(X)}finally{_.f()}}}catch(X){m.e(X)}finally{m.f()}}}catch(X){g.e(X)}finally{g.f()}}}catch(X){d.e(X)}finally{d.f()}var E=Array.from(u.values()),D={};E.forEach(function(X,O){D[X.name]=O});var R=0,G="",C=$(o),S;try{for(C.s();!(S=C.n()).done;){var F=Ee(S.value,2),z=F[0],P=F[1];P>R&&(R=P,G=z)}}catch(X){C.e(X)}finally{C.f()}var A=l.get(G)||[],k=G.split(":"),N=Ee(k,1),M=N[0],V=e.find(function(X){return X.name===M}),j=[];V!=null&&V.generateConstantData?j=V.generateConstantData().attributes:j=[{name:"a_zone"},{name:"a_zoneT"},{name:"a_side"}];var U=A.map(function(X){var O=new Array(E.length).fill(0);return j.forEach(function(J,ae){var le=D[J.name];le!==void 0&&ae<X.length&&(O[le]=X[ae])}),O});return{vertexShader:ic(e,a,i,E),fragmentShader:oc(e,a,i,s),uniforms:Zd(e,a,i),attributes:lc(),verticesPerEdge:R,constantData:U,constantAttributes:E,vertexCountsPerCombination:o,constantDataPerCombination:l}}function lc(r,n,t){return[{name:"a_edgeIndex",size:1,type:vn},{name:"a_color",size:4,type:ii,normalized:!0},{name:"a_id",size:4,type:ii,normalized:!0},{name:"a_opacity",size:1,type:vn}]}var uc=`#version 300 es
precision highp float;

in vec4 v_clamp;

// RGBA32F target: stores (tStart, tEnd, straightenFactor, pathLength).
out vec4 fragColor;

void main() {
  fragColor = v_clamp;
}
`,dc=(function(){function r(n,t){me(this,r),I(this,"uniformLocations",{});var e=t.paths,a=t.extremities,i=t.layers,s=t.nodeShapes,o=t.nodeLayers;this.gl=n,this.hasAttributeData=Ke([].concat(ce(e),ce(i))).floatsPerItem>0,this.hasNodeAttributeData=Object.keys(Qt(s,o).offsets).length>0,this.vertexShader=da(n,rc(e,a,i,s,o)),this.fragmentShader=ca(n,uc),this.program=ha(n,[this.vertexShader,this.fragmentShader]);var l=new Set;this.customUniforms=[];for(var u=0,d=[].concat(ce(e),ce(a));u<d.length;u++){var c=d[u],h=$(c.uniforms),g;try{for(h.s();!(g=h.n()).done;){var v=g.value;l.has(v.name)||(l.add(v.name),this.customUniforms.push(v))}}catch(y){h.e(y)}finally{h.f()}}var b=["u_sizeRatio","u_correctionRatio","u_cameraAngle","u_minEdgeThickness","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode","u_frameTextureWidth","u_frameTextureHeight"].concat(ce(this.customUniforms.map(function(y){return y.name}))),m=$(b),f;try{for(m.s();!(f=m.n()).done;){var x=f.value;this.uniformLocations[x]=n.getUniformLocation(this.program,x)}}catch(y){m.e(y)}finally{m.f()}this.vao=n.createVertexArray()}return be(r,[{key:"run",value:function(t,e,a,i,s){if(a!==0){var o=this.gl,l=this.uniformLocations;o.useProgram(this.program),o.bindVertexArray(this.vao),l.u_sizeRatio&&o.uniform1f(l.u_sizeRatio,t.sizeRatio),l.u_correctionRatio&&o.uniform1f(l.u_correctionRatio,t.correctionRatio),l.u_cameraAngle&&o.uniform1f(l.u_cameraAngle,t.cameraAngle),l.u_minEdgeThickness&&o.uniform1f(l.u_minEdgeThickness,t.minEdgeThickness),l.u_nodeDataTexture&&o.uniform1i(l.u_nodeDataTexture,t.nodeDataTextureUnit),l.u_nodeDataTextureWidth&&o.uniform1i(l.u_nodeDataTextureWidth,t.nodeDataTextureWidth),l.u_edgeDataTexture&&o.uniform1i(l.u_edgeDataTexture,t.edgeDataTextureUnit),l.u_edgeDataTextureWidth&&o.uniform1i(l.u_edgeDataTextureWidth,t.edgeDataTextureWidth),l.u_frameTextureWidth&&o.uniform1f(l.u_frameTextureWidth,e.getTextureWidth()),l.u_frameTextureHeight&&o.uniform1f(l.u_frameTextureHeight,e.getTextureHeight()),this.hasAttributeData&&i&&(i.bind(pt),l.u_edgeAttributeTexture&&o.uniform1i(l.u_edgeAttributeTexture,pt),l.u_edgeAttributeTextureWidth&&o.uniform1i(l.u_edgeAttributeTextureWidth,i.getTextureWidth()),l.u_edgeAttributeTexelsPerEdge&&o.uniform1i(l.u_edgeAttributeTexelsPerEdge,i.getTexelsPerItem())),this.hasNodeAttributeData&&s&&(s.bind(vt),l.u_layerAttributeTexture&&o.uniform1i(l.u_layerAttributeTexture,vt),l.u_layerAttributeTextureWidth&&o.uniform1i(l.u_layerAttributeTextureWidth,s.getTextureWidth()),l.u_layerAttributeTexelsPerNode&&o.uniform1i(l.u_layerAttributeTexelsPerNode,s.getTexelsPerItem()));var u=$(this.customUniforms),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;pa(o,this.uniformLocations[c.name],c)}}catch(h){u.e(h)}finally{u.f()}e.bindAsRenderTarget(),o.disable(o.BLEND),o.disable(o.DEPTH_TEST),o.drawArrays(o.POINTS,0,a),o.bindFramebuffer(o.FRAMEBUFFER,null),o.bindVertexArray(null)}}},{key:"kill",value:function(){var t=this.gl;t.deleteProgram(this.program),t.deleteShader(this.vertexShader),t.deleteShader(this.fragmentShader),t.deleteVertexArray(this.vao)}}])})();function ln(r,n,t,e,a,i){if(r.length===1)return"".concat(e," ").concat(n,"(int pathId, ").concat(a,`) {
  return path_`).concat(r[0].name,"_").concat(t,"(").concat(i,`);
}`);var s=r.map(function(o,l){return"    case ".concat(l,": return path_").concat(o.name,"_").concat(t,"(").concat(i,");")}).join(`
`);return"".concat(e," ").concat(n,"(int pathId, ").concat(a,`) {
  switch (pathId) {
`).concat(s,`
    default: return path_`).concat(r[0].name,"_").concat(t,"(").concat(i,`);
  }
}`)}var cc=`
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
`;function hc(r,n){var t=Re(r),e=Re(n);return`
float computeEdgeLabelAlpha(float bodyLength, float textWidthWebGL) {
  float ratio = textWidthWebGL > 0.0001 ? min(bodyLength / textWidthWebGL, 1.0) : 1.0;
  if (ratio < `.concat(t,`) return 0.0;
  if (ratio < `).concat(e,") return (ratio - ").concat(t,") / (").concat(e," - ").concat(t,`);
  return 1.0;
}
`)}var fc=`
float computeEdgeLabelScreenDir(int pathId, float t, vec2 source, vec2 target, mat3 matrix) {
  vec2 tangent = queryPathTangent(pathId, t, source, target);
  return (matrix * vec3(tangent, 0.0)).x < 0.0 ? -1.0 : 1.0;
}
`,gc=`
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
`;function ns(r){var n=r.paths,t=r.minVisibilityThreshold,e=r.fullVisibilityThreshold,a=n.some(function(o){return o.hasSharpCorners}),i=n.map(function(o){return"// --- Path: ".concat(o.name,` ---
`).concat(o.glsl,`

// Tangent/normal functions: analytical if provided, otherwise numerical
`).concat(o.analyticalTangentGlsl||Qo(o.name),`

// Auto-generated fallbacks for any missing path functions
`).concat(Jo(o.name,o.glsl),`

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

`.concat(dt,`
`).concat(Zt,`

// ============================================================================
// Path Functions (one block per path)
// ============================================================================

`).concat(i,`

// ============================================================================
// Path Query Selectors (dispatch by pathId)
// ============================================================================

`).concat(ln(n,"queryPathPosition","position","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(ln(n,"queryPathTangent","tangent","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(ln(n,"queryPathNormal","normal","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(ln(n,"queryPathLength","length","float","vec2 source, vec2 target","source, target"),`

`).concat(ln(n,"queryPathTAtDistance","t_at_distance","float","float dist, vec2 source, vec2 target","dist, source, target"),`

`).concat(s,`

// ============================================================================
// Shared helpers (body bounds, alpha ramp, screen direction, perpendicular offset)
// ============================================================================

`).concat(cc,`
`).concat(hc(t,e),`
`).concat(fc,`
`).concat(gc,`
`)}var vc=ot.fontSize,pc=new Map,rs=24,li=(rs+1)*2;function mc(r){var n=r.paths,t=r.fontSizeMode,e=r.headLengthRatio,a=r.tailLengthRatio,i=r.minVisibilityThreshold,s=r.fullVisibilityThreshold,o=r.keepUpright,l=t==="scaled",u=Kt(),d=Ke([].concat(ce(n),[u])),c=Tn(d),h=`#version 300 es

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

const float ATLAS_FONT_SIZE = `).concat(Re(vc),`;
const float HEAD_RATIO = `).concat(Re(e),`;
const float TAIL_RATIO = `).concat(Re(a),`;
const int RIBBON_SEGMENTS = `).concat(rs,`;

// Path attribute varyings (declared as plain locals since this shader has no FS inputs for them)
`).concat(c.vertexVaryingDeclarations.replace(/out /g,""),`

// Node size variables used by some path functions (self-loops, etc.)
float v_sourceNodeSize;
float v_targetNodeSize;

// Shared preamble: shape SDFs, path functions + selectors, clamp, helpers.
`).concat(ns({paths:n,minVisibilityThreshold:i,fullVisibilityThreshold:s}),`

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
`);return h}var bc=`#version 300 es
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
`;function yc(r,n,t,e){var a=e.shaderConfig,i=a.paths,s=a.fontSizeMode;if(i.length===0)throw new Error("createEdgeLabelBackgroundProgram: shaderConfig must declare at least one path");var o=Kt(),l=Ke([].concat(ce(i),[o])),u=rr([].concat(ce(i),[o]),l),d=mc(a),c=(function(h){function g(v,b,m){var f;return me(this,g),f=Ie(this,g,[v,b,m]),I(f,"totalCount",0),I(f,"bufferCapacity",0),I(f,"edgeAttributeTexture",null),f.edgeAttributeTexture=new nr(v,l),f.packedAttributeData=new Float32Array(l.floatsPerItem),f}return Fe(g,h),be(g,[{key:"getDefinition",value:function(){for(var b=WebGL2RenderingContext,m=b.FLOAT,f=b.UNSIGNED_BYTE,x=b.TRIANGLE_STRIP,y=[],p=0;p<li;p++)y.push([p]);var _=["u_matrix","u_sizeRatio","u_correctionRatio","u_pixelRatio","u_cameraAngle","u_resolution","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth"];return s==="scaled"&&_.push("u_zoomSizeRatio"),l.floatsPerItem>0&&_.push("u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"),{VERTICES:li,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:bc,METHOD:x,UNIFORMS:_,ATTRIBUTES:[{name:"a_edgeIndex",size:1,type:m},{name:"a_edgeAttrIndex",size:1,type:m},{name:"a_baseFontSize",size:1,type:m},{name:"a_totalTextWidth",size:1,type:m},{name:"a_positionMode",size:1,type:m},{name:"a_margin",size:1,type:m},{name:"a_padding",size:1,type:m},{name:"a_color",size:4,type:f,normalized:!0},{name:"a_id",size:4,type:f,normalized:!0}],CONSTANT_ATTRIBUTES:[{name:"a_vertexIndex",size:1,type:m}],CONSTANT_DATA:y}}},{key:"processEdgeLabelBackground",value:function(b,m,f){var x=0;if(this.edgeAttributeTexture&&l.floatsPerItem>0){x=this.edgeAttributeTexture.allocate(m);var y=this.packedAttributeData;ar(u,f.edgeAttributes,y,"",pc,0),this.edgeAttributeTexture.updateAllAttributes(m,y)}var p=this.floats,_=this.ints,T=b*this.STRIDE;p[T++]=f.edgeIndex,p[T++]=x,p[T++]=f.baseFontSize,p[T++]=f.totalTextWidth,p[T++]=f.positionMode,p[T++]=f.margin,p[T++]=f.padding,p[T++]=f.color,_[T++]=f.id}},{key:"setUniforms",value:function(b,m){var f=m.gl,x=m.uniformLocations;if(f.uniformMatrix3fv(x.u_matrix,!1,b.matrix),f.uniform1f(x.u_sizeRatio,b.sizeRatio),f.uniform1f(x.u_correctionRatio,b.correctionRatio),f.uniform1f(x.u_pixelRatio,b.pixelRatio),f.uniform1f(x.u_cameraAngle,b.cameraAngle),f.uniform2f(x.u_resolution,b.width,b.height),x.u_nodeDataTexture!==void 0&&f.uniform1i(x.u_nodeDataTexture,b.nodeDataTextureUnit),x.u_nodeDataTextureWidth!==void 0&&f.uniform1i(x.u_nodeDataTextureWidth,b.nodeDataTextureWidth),x.u_edgeDataTexture!==void 0&&f.uniform1i(x.u_edgeDataTexture,b.edgeDataTextureUnit),x.u_edgeDataTextureWidth!==void 0&&f.uniform1i(x.u_edgeDataTextureWidth,b.edgeDataTextureWidth),x.u_edgeFrameTexture!==void 0&&f.uniform1i(x.u_edgeFrameTexture,b.edgeFrameTextureUnit),x.u_edgeFrameTextureWidth!==void 0&&f.uniform1i(x.u_edgeFrameTextureWidth,b.edgeFrameTextureWidth),s==="scaled"&&x.u_zoomSizeRatio!==void 0){var y=this.renderer.getSetting("zoomToSizeRatioFunction");f.uniform1f(x.u_zoomSizeRatio,1/y(b.zoomRatio))}this.edgeAttributeTexture&&l.floatsPerItem>0&&x.u_edgeAttributeTexture!==void 0&&(this.edgeAttributeTexture.bind(pt),f.uniform1i(x.u_edgeAttributeTexture,pt),f.uniform1i(x.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),f.uniform1i(x.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem()))}},{key:"renderProgram",value:function(b,m){this.edgeAttributeTexture&&l.floatsPerItem>0&&this.edgeAttributeTexture.upload(),Pe(g,"renderProgram",this)([b,m])}},{key:"kill",value:function(){this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),Pe(g,"kill",this)([])}},{key:"drawWebGL",value:function(b,m){var f=m.gl;this.totalCount!==0&&f.drawArraysInstanced(f.TRIANGLE_STRIP,0,this.VERTICES,this.totalCount)}},{key:"reallocate",value:function(b){this.totalCount=b,b>this.bufferCapacity&&(this.bufferCapacity=Math.max(b,Math.ceil(this.bufferCapacity*1.5)||10),Pe(g,"reallocate",this)([this.bufferCapacity]))}}])})(mt);return new c(r,n,t)}function as(r){var n,t,e,a,i,s;return{paths:r.paths,headLengthRatio:(n=r.headLengthRatio)!==null&&n!==void 0?n:0,tailLengthRatio:(t=r.tailLengthRatio)!==null&&t!==void 0?t:0,fontSizeMode:(e=r.fontSizeMode)!==null&&e!==void 0?e:"fixed",minVisibilityThreshold:(a=r.minVisibilityThreshold)!==null&&a!==void 0?a:.7,fullVisibilityThreshold:(i=r.fullVisibilityThreshold)!==null&&i!==void 0?i:.8,keepUpright:(s=r.keepUpright)!==null&&s!==void 0?s:!0}}var xc=ot.fontSize,_c=17/64;function Tc(r){var n=r.paths,t=r.hasBorder,e=t===void 0?!1:t,a=r.fontSizeMode,i=a===void 0?"fixed":a,s=r.minVisibilityThreshold,o=s===void 0?.5:s,l=r.fullVisibilityThreshold,u=l===void 0?.6:l,d=r.keepUpright,c=d===void 0?!0:d,h=i==="scaled",g=n.some(function(x){return x.hasSharpCorners}),v=Kt(),b=Ke([].concat(ce(n),[v])),m=Tn(b),f=`#version 300 es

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
const float ATLAS_FONT_SIZE = `).concat(Re(xc),`;  // Base font size used in SDF atlas
const float VERTICAL_CENTER_RATIO = `).concat(Re(_c),`;  // Baseline to visual center ratio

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
`).concat(ns({paths:n,minVisibilityThreshold:o,fullVisibilityThreshold:u}),`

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
`);return f}function Sc(){var r=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},n=r.hasBorder,t=n===void 0?!1:n,e=`#version 300 es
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
`);return e}function Ec(r){var n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:!1,t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"fixed",e=["u_matrix","u_sizeRatio","u_correctionRatio","u_pixelRatio","u_cameraAngle","u_sdfBufferPixels","u_resolution","u_atlasSize","u_atlas","u_gamma","u_sdfBuffer","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"];t==="scaled"&&e.push("u_zoomSizeRatio"),n&&e.push("u_borderWidth");var a=$(r),i;try{for(a.s();!(i=a.n()).done;){var s=i.value,o=$(s.uniforms),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;e.includes(u.name)||e.push(u.name)}}catch(d){o.e(d)}finally{o.f()}}}catch(d){a.e(d)}finally{a.f()}return e}function wc(r){var n=r.hasBorder,t=n===void 0?!1:n,e=r.fontSizeMode,a=e===void 0?"fixed":e;return{vertexShader:Tc(r),fragmentShader:Sc({hasBorder:t}),uniforms:Ec(r.paths,t,a)}}var Ac=new Map;function Rc(r){switch(r){case"over":return 0;case"above":return 1;case"below":return 2;case"auto":return 3;default:return 0}}function Dc(r,n,t,e){var a=e.color,i=e.margin,s=e.textBorder,o=as(e),l=o.paths,u=o.fontSizeMode,d=o.minVisibilityThreshold,c=o.fullVisibilityThreshold,h=o.keepUpright,g=!!s,v=wc({paths:l,hasBorder:g,fontSizeMode:u,minVisibilityThreshold:d,fullVisibilityThreshold:c,keepUpright:h}),b=(function(m){function f(x,y,p){var _;me(this,f),_=Ie(this,f,[x,y,p]),I(_,"atlasTexture",null),I(_,"atlasNeedsUpdate",!1),I(_,"refreshTimeout",null),I(_,"labelGlyphCache",new Map),I(_,"edgeAttributeTexture",null);var T=Kt();if(_.attributeLayout=Ke([].concat(ce(l),[T])),_.attrDescriptors=rr([].concat(ce(l),[T]),_.attributeLayout),_.edgeAttributeTexture=new nr(x,_.attributeLayout),_.packedAttributeData=new Float32Array(_.attributeLayout.floatsPerItem),_.atlasManager=new $t,_.gamma=.025,_.sdfBuffer=ot.cutoff,_.atlasTexture=x.createTexture(),!_.atlasTexture)throw new Error("EdgeLabelProgram: failed to create atlas texture");x.bindTexture(x.TEXTURE_2D,_.atlasTexture),x.texParameteri(x.TEXTURE_2D,x.TEXTURE_WRAP_S,x.CLAMP_TO_EDGE),x.texParameteri(x.TEXTURE_2D,x.TEXTURE_WRAP_T,x.CLAMP_TO_EDGE),x.texParameteri(x.TEXTURE_2D,x.TEXTURE_MIN_FILTER,x.LINEAR),x.texParameteri(x.TEXTURE_2D,x.TEXTURE_MAG_FILTER,x.LINEAR),x.bindTexture(x.TEXTURE_2D,null),_.atlasManager.on($t.ATLAS_UPDATED_EVENT,function(){_.atlasNeedsUpdate=!0,_.refreshTimeout!==null&&clearTimeout(_.refreshTimeout),_.refreshTimeout=setTimeout(function(){_.refreshTimeout=null,_.renderer.refresh()},0)});var w={family:"sans-serif",weight:"normal",style:"normal"};return _.defaultFontKey=_.atlasManager.registerFont(w),_}return Fe(f,m),be(f,[{key:"getDefinition",value:function(){var y=WebGL2RenderingContext,p=y.FLOAT,_=y.UNSIGNED_BYTE,T=y.TRIANGLE_STRIP,w=new Set,E=[],D=$(l),R;try{for(D.s();!(R=D.n()).done;){var G=R.value,C=$(G.attributes),S;try{for(C.s();!(S=C.n()).done;){var F=S.value,z=F.name.startsWith("a_")?F.name:"a_".concat(F.name);w.has(z)||(w.add(z),E.push({name:z,size:F.size,type:F.type}))}}catch(P){C.e(P)}finally{C.f()}}}catch(P){D.e(P)}finally{D.f()}return{VERTICES:4,VERTEX_SHADER_SOURCE:v.vertexShader,FRAGMENT_SHADER_SOURCE:v.fragmentShader,METHOD:T,UNIFORMS:v.uniforms,ATTRIBUTES:[{name:"a_edgeIndex",size:1,type:p},{name:"a_edgeAttrIndex",size:1,type:p},{name:"a_baseFontSize",size:1,type:p},{name:"a_charMetrics",size:4,type:p},{name:"a_charDims",size:4,type:p},{name:"a_texCoords",size:4,type:p},{name:"a_labelParams",size:2,type:p},{name:"a_color",size:4,type:_,normalized:!0}].concat(ce(g?[{name:"a_borderColor",size:4,type:_,normalized:!0}]:[]),ce(E.filter(function(P){return!["a_curvature","curvature"].includes(P.name)}))),CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:p}],CONSTANT_DATA:[[0,0],[1,0],[0,1],[1,1]]}}},{key:"prepareLabelGlyphs",value:function(y,p){if(p.hidden||!p.text){this.labelGlyphCache.delete(y);return}var _=p.text,T=p.fontKey||this.defaultFontKey;this.atlasManager.ensureGlyphs(_,T);var w=[],E=[],D=0,R=$(_),G;try{for(R.s();!(G=R.n()).done;){var C=G.value,S=C.codePointAt(0);if(S===void 0){w.push(void 0),E.push(D);continue}var F=this.atlasManager.getGlyph(S,T);w.push(F),E.push(D),F&&(D+=F.advance)}}catch(z){R.e(z)}finally{R.f()}this.labelGlyphCache.set(y,{glyphs:w,xOffsets:E,totalWidth:D})}},{key:"processCharacter",value:function(y,p,_,T){var w,E,D,R=this.floats,G=this.STRIDE,C=y*G,S=this.labelGlyphCache.get(p.parentKey);if(!S||!S.glyphs[T]){for(var F=0;F<G;F++)R[C+F]=0;return}var z=S.glyphs[T],P=S.xOffsets[T],A=f.labelColor,k=A&&_e(A)==="object"&&"color"in A&&A.color?A.color:p.color,N=it(k),M=C;R[M++]=p.edgeIndex,R[M++]=(w=(E=this.edgeAttributeTexture)===null||E===void 0?void 0:E.getIndex(p.parentKey))!==null&&w!==void 0?w:0,R[M++]=p.size,R[M++]=P,R[M++]=z.advance,R[M++]=S.totalWidth,R[M++]=Rc(p.position),R[M++]=z.atlasWidth,R[M++]=z.atlasHeight,R[M++]=z.bearingX,R[M++]=-z.bearingY,R[M++]=z.atlasX,R[M++]=z.atlasY,R[M++]=z.atlasWidth,R[M++]=z.atlasHeight;var V=(D=f.labelMargin)!==null&&D!==void 0?D:p.margin;if(R[M++]=V,R[M++]=0,R[M++]=N,g&&s){var j;typeof s.color=="string"?j=s.color:j=s.color.color||"#ffffff",R[M++]=it(j)}var U=new Set,X=$(l),O;try{for(X.s();!(O=X.n()).done;){var J=O.value,ae=$(J.attributes),le;try{for(ae.s();!(le=ae.n()).done;){var fe=le.value,oe=fe.name.startsWith("a_")?fe.name.slice(2):fe.name;if(oe!=="curvature"&&!U.has(oe)){U.add(oe);for(var te=0;te<fe.size;te++)R[M++]=0}}}catch(ie){ae.e(ie)}finally{ae.f()}}}catch(ie){X.e(ie)}finally{X.f()}}},{key:"processEdgeLabel",value:function(y,p,_){if(this.prepareLabelGlyphs(y,_),this.edgeAttributeTexture&&!_.hidden&&_.text){this.edgeAttributeTexture.allocate(y);var T=this.packedAttributeData;ar(this.attrDescriptors,_.edgeAttributes,T,"",Ac,0),this.edgeAttributeTexture.updateAllAttributes(y,T)}return Pe(f,"processLabel",this)([y,p,_])}},{key:"updateAtlasTexture",value:function(){if(this.atlasNeedsUpdate){var y=this.normalProgram.gl,p=this.atlasManager.getTextures();if(p.length!==0){var _=p[0];y.bindTexture(y.TEXTURE_2D,this.atlasTexture),y.texImage2D(y.TEXTURE_2D,0,y.RGBA,_.width,_.height,0,y.RGBA,y.UNSIGNED_BYTE,_.data),y.bindTexture(y.TEXTURE_2D,null),this.atlasNeedsUpdate=!1}}}},{key:"setUniforms",value:function(y,p){var _=p.gl,T=p.uniformLocations,w=this.atlasManager.getTextures(),E=w.length>0?[w[0].width,w[0].height]:[1,1];if(_.uniformMatrix3fv(T.u_matrix,!1,y.matrix),_.uniform1f(T.u_sizeRatio,y.sizeRatio),_.uniform1f(T.u_correctionRatio,y.correctionRatio),_.uniform1f(T.u_pixelRatio,y.pixelRatio),_.uniform1f(T.u_cameraAngle,y.cameraAngle),_.uniform1f(T.u_sdfBufferPixels,ot.buffer),_.uniform2f(T.u_resolution,y.width,y.height),_.uniform2f(T.u_atlasSize,E[0],E[1]),_.uniform1f(T.u_gamma,this.gamma),_.uniform1f(T.u_sdfBuffer,this.sdfBuffer),_.activeTexture(_.TEXTURE0),_.bindTexture(_.TEXTURE_2D,this.atlasTexture),_.uniform1i(T.u_atlas,0),T.u_nodeDataTexture!==void 0&&_.uniform1i(T.u_nodeDataTexture,y.nodeDataTextureUnit),T.u_nodeDataTextureWidth!==void 0&&_.uniform1i(T.u_nodeDataTextureWidth,y.nodeDataTextureWidth),T.u_edgeDataTexture!==void 0&&_.uniform1i(T.u_edgeDataTexture,y.edgeDataTextureUnit),T.u_edgeDataTextureWidth!==void 0&&_.uniform1i(T.u_edgeDataTextureWidth,y.edgeDataTextureWidth),T.u_edgeFrameTexture!==void 0&&_.uniform1i(T.u_edgeFrameTexture,y.edgeFrameTextureUnit),T.u_edgeFrameTextureWidth!==void 0&&_.uniform1i(T.u_edgeFrameTextureWidth,y.edgeFrameTextureWidth),g&&s&&T.u_borderWidth!==void 0){var D=s.width/ot.buffer*this.sdfBuffer;_.uniform1f(T.u_borderWidth,D)}if(this.edgeAttributeTexture&&T.u_edgeAttributeTexture!==void 0&&(this.edgeAttributeTexture.bind(pt),_.uniform1i(T.u_edgeAttributeTexture,pt),_.uniform1i(T.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),_.uniform1i(T.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem())),u==="scaled"&&T.u_zoomSizeRatio!==void 0){var R=this.renderer.getSetting("zoomToSizeRatioFunction"),G=1/R(y.zoomRatio);_.uniform1f(T.u_zoomSizeRatio,G)}}},{key:"renderProgram",value:function(y,p){this.updateAtlasTexture(),this.atlasManager.hasPendingGlyphs()&&(this.atlasManager.flush(),this.updateAtlasTexture()),this.edgeAttributeTexture&&this.edgeAttributeTexture.upload(),Pe(f,"renderProgram",this)([y,p])}},{key:"registerFont",value:function(y){var p=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"normal",_=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"normal";return this.atlasManager.registerFont({family:y,weight:p,style:_})}},{key:"getAtlasManager",value:function(){return this.atlasManager}},{key:"ensureGlyphsReady",value:function(y,p){var _=p||this.defaultFontKey,T=$(y),w;try{for(T.s();!(w=T.n()).done;){var E=w.value;this.atlasManager.ensureGlyphs(E,_)}}catch(D){T.e(D)}finally{T.f()}this.atlasManager.flush()}},{key:"measureLabelAtlasWidth",value:function(y,p){var _=p||this.defaultFontKey;this.atlasManager.ensureGlyphs(y,_),this.atlasManager.hasPendingGlyphs()&&this.atlasManager.flush();var T=0,w=$(y),E;try{for(w.s();!(E=w.n()).done;){var D=E.value,R=D.codePointAt(0);if(R!==void 0){var G=this.atlasManager.getGlyph(R,_);G&&(T+=G.advance)}}}catch(C){w.e(C)}finally{w.f()}return T}},{key:"measureLabel",value:function(y,p,_){var T=this.measureLabelAtlasWidth(y,_),w=p/ot.fontSize;return{width:T*w,height:p,textHeight:p}}},{key:"kill",value:function(){var y=this.normalProgram.gl;this.refreshTimeout!==null&&(clearTimeout(this.refreshTimeout),this.refreshTimeout=null),this.atlasTexture&&(y.deleteTexture(this.atlasTexture),this.atlasTexture=null),this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),this.atlasManager.destroy(),this.labelGlyphCache.clear(),Pe(f,"kill",this)([])}}])})(Ko);return I(b,"labelColor",a),I(b,"labelMargin",i),new b(r,n,t)}function Cc(){var r=`
// No extremity - always returns positive (outside)
float extremity_none(vec2 uv, float lengthRatio, float widthRatio) {
  return 1.0;
}
`;return{name:"none",glsl:r,length:0,widthFactor:1,margin:0,uniforms:[],attributes:[]}}function kc(r,n,t,e,a,i,s){var o,l,u=es(e),d=u.paths,c=u.layers,h=u.defaultHead,g=u.defaultTail,v=[Cc()].concat(ce(u.extremities)),b={},m={};d.forEach(function(C,S){return b[C.name]=S}),v.forEach(function(C,S){return m[C.name]=S});var f=(o=m[h])!==null&&o!==void 0?o:0,x=(l=m[g])!==null&&l!==void 0?l:0,y=null,p=Ke([].concat(ce(d),ce(c))),_=(function(C){function S(F,z,P){var A;me(this,S),y||(y=si({paths:d,extremities:v,layers:c,antialias:a})),A=Ie(this,S,[F,z,P]),I(A,"layerLifecycles",new Map),I(A,"needsShaderRegeneration",!1),I(A,"edgeAttributeTexture",null),I(A,"layout",p),I(A,"attrDescriptors",[]),I(A,"lifecycleIndexOffset",d.length),A._pickingBuffer=z,A.edgeAttributeTexture=new nr(F,A.layout),A.packedAttributeData=new Float32Array(A.layout.floatsPerItem),c.forEach(function(N,M){if(N.lifecycle){var V={gl:F,renderer:{refresh:function(){return P.refresh()}},getUniformLocation:function(U){return F.getUniformLocation(A.normalProgram.program,U)},requestShaderRegeneration:function(){A.needsShaderRegeneration=!0},requestRefresh:function(){P.refresh()}};A.layerLifecycles.set(M,N.lifecycle(V))}}),A.layerLifecycles.forEach(function(N){var M;return(M=N.init)===null||M===void 0?void 0:M.call(N)});var k=new Map;return A.layerLifecycles.forEach(function(N,M){N.getAttributeData&&k.set(d.length+M,N)}),A.attrDescriptors=rr([].concat(ce(d),ce(c)),A.layout,k),A}return Fe(S,C),be(S,[{key:"getAttributeTexture",value:function(){return this.edgeAttributeTexture}},{key:"resolveEdgeIds",value:function(z,P,A){var k=z,N=0,M=f,V=x,j=P?k.selfLoopPath:A&&k.parallelPath?k.parallelPath:k.path;j&&b[j]!==void 0&&(N=b[j]),k.head&&k.head!=="none"&&m[k.head]!==void 0&&(M=m[k.head]),k.tail&&k.tail!=="none"&&m[k.tail]!==void 0&&(V=m[k.tail]);var U=v[M],X=v[V];return{pathId:N,headId:M,tailId:V,headLengthRatio:gt(U.length)?0:U.length,tailLengthRatio:gt(X.length)?0:X.length}}},{key:"getDefinition",value:function(){var z=WebGL2RenderingContext,P=z.TRIANGLE_STRIP,A=P,k=y;return{VERTICES:k.verticesPerEdge,VERTEX_SHADER_SOURCE:k.vertexShader,FRAGMENT_SHADER_SOURCE:k.fragmentShader,METHOD:A,UNIFORMS:k.uniforms,ATTRIBUTES:k.attributes,CONSTANT_ATTRIBUTES:k.constantAttributes,CONSTANT_DATA:k.constantData}}},{key:"maybeRegenerateShaders",value:function(){var z=this;if(this.needsShaderRegeneration){this.needsShaderRegeneration=!1;var P=c.map(function(U,X){var O=z.layerLifecycles.get(X);return O!=null&&O.regenerate?O.regenerate():U});y=si({paths:d,extremities:v,layers:P,antialias:this.renderer.getSetting("antialiasEdges")});var A=this.normalProgram.gl,k=this.normalProgram,N=k.program,M=k.buffer,V=k.vertexShader,j=k.fragmentShader;A.deleteProgram(N),A.deleteBuffer(M),A.deleteShader(V),A.deleteShader(j),this.normalProgram=this.getProgramInfo("normal",A,y.vertexShader,y.fragmentShader,this._pickingBuffer)}}},{key:"process",value:function(z,P,A,k,N,M){var V=P*this.STRIDE;if(N.visibility==="hidden"||A.visibility==="hidden"||k.visibility==="hidden"){for(var j=V+this.STRIDE;V<j;V++)this.floats[V]=0;this.floats[P*this.STRIDE]=Xo;return}this.processVisibleItem(Vn(z),V,A,k,N,M)}},{key:"processVisibleItem",value:function(z,P,A,k,N,M){var V,j=this.floats,U=this.ints;j[P++]=M,j[P++]=it(N.color),U[P++]=z,j[P++]=(V=N.opacity)!==null&&V!==void 0?V:1;var X=this.packedAttributeData;ar(this.attrDescriptors,N,X,N.color,this.layerLifecycles,this.lifecycleIndexOffset),this.edgeAttributeTexture.updateAllAttributesAtRow(M,X)}},{key:"setUniforms",value:function(z,P){var A=this,k=P.gl,N=P.uniformLocations;N.u_matrix&&k.uniformMatrix3fv(N.u_matrix,!1,z.matrix),N.u_sizeRatio&&k.uniform1f(N.u_sizeRatio,z.sizeRatio),N.u_correctionRatio&&k.uniform1f(N.u_correctionRatio,z.correctionRatio),N.u_zoomRatio&&k.uniform1f(N.u_zoomRatio,z.zoomRatio),N.u_pixelRatio&&k.uniform1f(N.u_pixelRatio,z.pixelRatio),N.u_cameraAngle&&k.uniform1f(N.u_cameraAngle,z.cameraAngle),N.u_feather&&k.uniform1f(N.u_feather,z.antiAliasingFeather),N.u_minEdgeThickness&&k.uniform1f(N.u_minEdgeThickness,z.minEdgeThickness),N.u_pickingPadding&&k.uniform1f(N.u_pickingPadding,z.edgePickingPadding),N.u_nodeDataTexture&&k.uniform1i(N.u_nodeDataTexture,z.nodeDataTextureUnit),N.u_nodeDataTextureWidth&&k.uniform1i(N.u_nodeDataTextureWidth,z.nodeDataTextureWidth),N.u_edgeDataTexture&&k.uniform1i(N.u_edgeDataTexture,z.edgeDataTextureUnit),N.u_edgeDataTextureWidth&&k.uniform1i(N.u_edgeDataTextureWidth,z.edgeDataTextureWidth),N.u_edgeFrameTexture&&k.uniform1i(N.u_edgeFrameTexture,z.edgeFrameTextureUnit),N.u_edgeFrameTextureWidth&&k.uniform1i(N.u_edgeFrameTextureWidth,z.edgeFrameTextureWidth),this.edgeAttributeTexture&&this.layout.floatsPerItem>0&&(this.edgeAttributeTexture.bind(pt),N.u_edgeAttributeTexture&&k.uniform1i(N.u_edgeAttributeTexture,pt),N.u_edgeAttributeTextureWidth&&k.uniform1i(N.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),N.u_edgeAttributeTexelsPerEdge&&k.uniform1i(N.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem()));var M=new Set;d.forEach(function(V){V.uniforms.forEach(function(j){M.has(j.name)||(M.add(j.name),A.setTypedUniform(j,P))})}),v.forEach(function(V){V.uniforms.forEach(function(j){M.has(j.name)||(M.add(j.name),A.setTypedUniform(j,P))})}),c.forEach(function(V){V.uniforms.forEach(function(j){M.has(j.name)||(M.add(j.name),A.setTypedUniform(j,P))})})}},{key:"render",value:function(z,P,A){this.maybeRegenerateShaders(),Pe(S,"render",this)([z,P,A])}},{key:"renderProgram",value:function(z,P){this.layerLifecycles.forEach(function(A){var k;return(k=A.beforeRender)===null||k===void 0?void 0:k.call(A)}),Pe(S,"renderProgram",this)([z,P])}},{key:"uploadAttributeTexture",value:function(){this.edgeAttributeTexture&&this.layout.floatsPerItem>0&&this.edgeAttributeTexture.upload()}},{key:"kill",value:function(){this.layerLifecycles.forEach(function(z){var P;return(P=z.kill)===null||P===void 0?void 0:P.call(z)}),this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),Pe(S,"kill",this)([])}}])})(mt),T=v[f],w=v[x],E=K({paths:d,headLengthRatio:gt(T.length)?0:T.length,tailLengthRatio:gt(w.length)?0:w.length},e.label),D=as(E),R=function(){return{labelProgram:Dc(r,null,t,E),labelBackgroundProgram:yc(r,n,t,{shaderConfig:D})}},G=new dc(r,{paths:d,extremities:v,layers:c,nodeShapes:i,nodeLayers:s});return{edgeProgram:new _(r,null,t),createLabelPrograms:R,framePass:G}}function Lc(r){return _e(r)==="object"&&"uniforms"in r&&Array.isArray(r.uniforms)}function Pc(r){return _e(r)==="object"&&"uniforms"in r&&"attributes"in r&&"glsl"in r}function Ic(r){return _e(r)==="object"&&"uniforms"in r&&"attributes"in r&&"segments"in r}function Fc(r){return _e(r)==="object"&&"uniforms"in r&&"attributes"in r&&"length"in r}function Nc(r){return _e(r)==="object"&&"uniforms"in r&&"attributes"in r&&"glsl"in r}function Gc(r){return _e(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function zc(r){return _e(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function Mc(r){return _e(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function Wc(r){if(Lc(r))return r;if(Gc(r))return{name:r.name,glsl:r.glsl,inradiusFactor:r.inradiusFactor,uniforms:[]};throw new Error("Invalid node shape specification: ".concat(JSON.stringify(r)))}function Bc(r){if(Pc(r))return r;if(bu(r))return{name:r.name,glsl:r.glsl,uniforms:[],attributes:[]};throw new Error("Invalid node layer specification: ".concat(JSON.stringify(r)))}function Oc(r){if(Ic(r))return r;if(zc(r))return{name:r.name,glsl:r.glsl,segments:r.segments,uniforms:[],attributes:[]};throw new Error("Invalid edge path specification: ".concat(JSON.stringify(r)))}function Uc(r){if(Nc(r))return r;if(yu(r))return{name:r.name,glsl:r.glsl,uniforms:[],attributes:[]};throw new Error("Invalid edge layer specification: ".concat(JSON.stringify(r)))}function jc(r){if(Fc(r))return r;if(Mc(r))return{name:r.name,glsl:r.glsl,length:r.length,widthFactor:r.widthFactor,margin:0,uniforms:[],attributes:[]};throw new Error("Invalid edge extremity specification: ".concat(JSON.stringify(r)))}function is(r){var n,t,e=(n=r?.shapes)!==null&&n!==void 0?n:Gr.shapes,a=(t=r?.layers)!==null&&t!==void 0?t:Gr.layers,i=e.map(Wc),s=a.map(Bc);if(i.length===0)throw new Error("At least one node shape must be specified.");if(s.length===0)throw new Error("At least one node layer must be specified.");return{shapes:i,layers:s}}function Hc(r){var n,t,e,a=(n=r?.paths)!==null&&n!==void 0?n:Wn.paths,i=(t=r?.extremities)!==null&&t!==void 0?t:Wn.extremities,s=(e=r?.layers)!==null&&e!==void 0?e:Wn.layers,o=a.map(Oc),l=i.map(jc).filter(function(d){return d!==null}),u=s.map(Uc);if(o.length===0)throw new Error("At least one edge path must be specified.");if(u.length===0)throw new Error("At least one edge layer must be specified.");return{paths:o,extremities:l,layers:u}}function os(r,n){var t={},e=$(r),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;i.variables&&Object.assign(t,i.variables)}}catch(s){e.e(s)}finally{e.f()}return Object.assign(t,n||{}),t}function $c(r,n,t,e,a){var i=is(e),s=i.shapes,o=i.layers,l=os(s,e?.variables),u=Hd(r,n,t,{shapes:s,layers:o,label:e?.label,backdrop:e?.backdrop,labelAttachments:e?.labelAttachments},a);return K(K({},u),{},{variables:l})}function Vc(r,n,t,e,a,i){var s=Hc(e),o=s.paths,l=s.extremities,u=s.layers,d=is(i),c=d.shapes,h=d.layers,g=os(o,e?.variables),v=kc(r,n,t,{paths:o,extremities:l,layers:u,defaultHead:e?.defaultHead,defaultTail:e?.defaultTail,label:e?.label},a,c,h);return K(K({},v),{},{variables:g,paths:o})}var qc=2;function Xc(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:qc,a=n.canvas,i=a.width,s=a.height,o=t.x,l=t.y,u=t.rowHeight,d=t.maxRowWidth,c={},h=[],g=$(r),v;try{for(g.s();!(v=g.n()).done;){var b=v.value,m=b.width+e,f=b.height+e;if(m>i||f>s||o+m>i&&l+u+f>s){h.push(b);continue}o+m>i&&(d=Math.max(d,o),o=0,l+=u,u=f),b.draw(n,o,l),c[b.key]={x:o,y:l,width:b.width,height:b.height},o+=m,u=Math.max(u,f)}}catch(x){g.e(x)}finally{g.f()}return d=Math.max(d,o),{atlas:c,cursor:{x:o,y:l,rowHeight:u,maxRowWidth:d},remaining:h}}function Oe(r,n,t,e){var a=Object.defineProperty;try{a({},"",{})}catch{a=0}Oe=function(i,s,o,l){function u(d,c){Oe(i,d,function(h){return this._invoke(d,c,h)})}s?a?a(i,s,{value:o,enumerable:!l,configurable:!l,writable:!l}):i[s]=o:(u("next",0),u("throw",1),u("return",2))},Oe(r,n,t,e)}function je(){var r,n,t=typeof Symbol=="function"?Symbol:{},e=t.iterator||"@@iterator",a=t.toStringTag||"@@toStringTag";function i(g,v,b,m){var f=v&&v.prototype instanceof o?v:o,x=Object.create(f.prototype);return Oe(x,"_invoke",(function(y,p,_){var T,w,E,D=0,R=_||[],G=!1,C={p:0,n:0,v:r,a:S,f:S.bind(r,4),d:function(F,z){return T=F,w=0,E=r,C.n=z,s}};function S(F,z){for(w=F,E=z,n=0;!G&&D&&!P&&n<R.length;n++){var P,A=R[n],k=C.p,N=A[2];F>3?(P=N===z)&&(E=A[(w=A[4])?5:(w=3,3)],A[4]=A[5]=r):A[0]<=k&&((P=F<2&&k<A[1])?(w=0,C.v=z,C.n=A[1]):k<N&&(P=F<3||A[0]>z||z>N)&&(A[4]=F,A[5]=z,C.n=N,w=0))}if(P||F>1)return s;throw G=!0,z}return function(F,z,P){if(D>1)throw TypeError("Generator is already running");for(G&&z===1&&S(z,P),w=z,E=P;(n=w<2?r:E)||!G;){T||(w?w<3?(w>1&&(C.n=-1),S(w,E)):C.n=E:C.v=E);try{if(D=2,T){if(w||(F="next"),n=T[F]){if(!(n=n.call(T,E)))throw TypeError("iterator result is not an object");if(!n.done)return n;E=n.value,w<2&&(w=0)}else w===1&&(n=T.return)&&n.call(T),w<2&&(E=TypeError("The iterator does not provide a '"+F+"' method"),w=1);T=r}else if((n=(G=C.n<0)?E:y.call(p,C))!==s)break}catch(A){T=r,w=1,E=A}finally{D=1}}return{value:n,done:G}}})(g,b,m),!0),x}var s={};function o(){}function l(){}function u(){}n=Object.getPrototypeOf;var d=[][e]?n(n([][e]())):(Oe(n={},e,function(){return this}),n),c=u.prototype=o.prototype=Object.create(d);function h(g){return Object.setPrototypeOf?Object.setPrototypeOf(g,u):(g.__proto__=u,Oe(g,a,"GeneratorFunction")),g.prototype=Object.create(c),g}return l.prototype=u,Oe(c,"constructor",u),Oe(u,"constructor",l),l.displayName="GeneratorFunction",Oe(u,a,"GeneratorFunction"),Oe(c),Oe(c,a,"Generator"),Oe(c,e,function(){return this}),Oe(c,"toString",function(){return"[object Generator]"}),(je=function(){return{w:i,m:h}})()}function ui(r,n,t,e,a,i,s){try{var o=r[i](s),l=o.value}catch(u){return void t(u)}o.done?n(l):Promise.resolve(l).then(e,a)}function Vt(r){return function(){var n=this,t=arguments;return new Promise(function(e,a){var i=r.apply(n,t);function s(l){ui(i,e,a,s,o,"next",l)}function o(l){ui(i,e,a,s,o,"throw",l)}s(void 0)})}}var In=new Map,di=!1;function Yc(r){return new Promise(function(n,t){var e=new FileReader;e.onload=function(){return n(e.result)},e.onerror=t,e.readAsDataURL(r)})}function Kc(r){if(!In.has(r)){var n=fetch(r).then(function(t){return t.blob()}).then(Yc).catch(function(){return In.delete(r),null});In.set(r,n)}return In.get(r)}function Zc(r){return jr.apply(this,arguments)}function jr(){return jr=Vt(je().m(function r(n){var t,e,a;return je().w(function(i){for(;;)switch(i.n){case 0:return t=document.createElement("div"),t.innerHTML=n,e=Array.from(t.querySelectorAll("img[src]")),a=e.filter(function(s){return!s.getAttribute("src").startsWith("data:")}),i.n=1,Promise.all(a.map((function(){var s=Vt(je().m(function o(l){var u;return je().w(function(d){for(;;)switch(d.n){case 0:return d.n=1,Kc(l.getAttribute("src"));case 1:u=d.v,u&&l.setAttribute("src",u);case 2:return d.a(2)}},o)}));return function(o){return s.apply(this,arguments)}})()));case 1:return i.a(2,t.innerHTML)}},r)})),jr.apply(this,arguments)}function ss(r){return Hr.apply(this,arguments)}function Hr(){return Hr=Vt(je().m(function r(n){var t,e,a,i,s,o,l,u,d,c,h,g,v,b=arguments;return je().w(function(m){for(;;)switch(m.n){case 0:if(t=b.length>1&&b[1]!==void 0?b[1]:1,e=n instanceof SVGElement?new XMLSerializer().serializeToString(n):n,a=new DOMParser,i=a.parseFromString(e,"image/svg+xml"),s=i.querySelector("svg"),s){m.n=1;break}return m.a(2,null);case 1:if(o=parseFloat(s.getAttribute("width")||""),l=parseFloat(s.getAttribute("height")||""),(!(o>0)||!(l>0))&&(u=s.getAttribute("viewBox"),u&&(d=u.trim().split(/[\s,]+/),o=parseFloat(d[2]),l=parseFloat(d[3]))),!(!(o>0)||!(l>0))){m.n=2;break}return console.warn("Sigma: SVG label attachment has no parseable dimensions — skipped."),m.a(2,null);case 2:return c=Math.ceil(o*t),h=Math.ceil(l*t),g=new Blob([e],{type:"image/svg+xml"}),v=URL.createObjectURL(g),m.a(2,new Promise(function(f){var x=new Image;x.onload=function(){var y=document.createElement("canvas");y.width=c,y.height=h,y.getContext("2d").drawImage(x,0,0,c,h),URL.revokeObjectURL(v);try{y.getContext("2d").getImageData(0,0,1,1)}catch(p){if(p instanceof DOMException&&p.name==="SecurityError"){di||(di=!0,console.warn('Sigma: A label attachment was skipped because the rendered canvas is tainted. SVG with <foreignObject> (used by the "html" attachment type) is blocked in Chromium and Safari. Use type: "canvas" with Canvas 2D rendering instead.')),f(null);return}throw p}f(y)},x.onerror=function(){URL.revokeObjectURL(v),f(null)},x.src=v}))}},r)})),Hr.apply(this,arguments)}function Qc(r,n){var t=document.createElement("div");t.style.cssText="position:fixed;left:-99999px;top:0;visibility:hidden;width:max-content;height:max-content",t.innerHTML=(n?"<style>".concat(n,"</style>"):"")+r,document.body.appendChild(t);var e=t.getBoundingClientRect(),a=e.width,i=e.height;return document.body.removeChild(t),{width:Math.ceil(a),height:Math.ceil(i)}}function Jc(r,n,t,e){return $r.apply(this,arguments)}function $r(){return $r=Vt(je().m(function r(n,t,e,a){var i,s,o,l,u,d,c,h,g=arguments;return je().w(function(v){for(;;)switch(v.n){case 0:return i=g.length>4&&g[4]!==void 0?g[4]:1,s=n instanceof HTMLElement?n.outerHTML:n,v.n=1,Zc(s);case 1:return o=v.v,(e==null||a==null)&&(l=Qc(o,t),e=e??l.width,a=a??l.height),u=Math.ceil(e*i),d=Math.ceil(a*i),c=t?"<style>".concat(t,"</style>"):"",h='<svg xmlns="http://www.w3.org/2000/svg" '+'width="'.concat(u,'" height="').concat(d,'" viewBox="0 0 ').concat(e," ").concat(a,'">')+'<foreignObject width="'.concat(e,'" height="').concat(a,'">')+'<body xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0">'.concat(c).concat(o,"</body>")+"</foreignObject></svg>",v.a(2,ss(h,1))}},r)})),$r.apply(this,arguments)}function eh(r){return Vr.apply(this,arguments)}function Vr(){return Vr=Vt(je().m(function r(n){var t,e=arguments,a;return je().w(function(i){for(;;)switch(i.n){case 0:t=e.length>1&&e[1]!==void 0?e[1]:1,a=n.type,i.n=a==="canvas"?1:a==="svg"?2:a==="html"?3:4;break;case 1:return i.a(2,n.canvas);case 2:return i.a(2,ss(n.svg,t));case 3:return i.a(2,Jc(n.html,n.css,n.width,n.height,t));case 4:return i.a(2)}},r)})),Vr.apply(this,arguments)}var zt=2048,th=(function(){function r(n,t,e){me(this,r),I(this,"cache",new Map),I(this,"pending",new Set),I(this,"atlas",{}),I(this,"glTexture",null),I(this,"dirty",!0),this.gl=n,this.renderers=t,this.scheduleRender=e,this.packCanvas=document.createElement("canvas"),this.packCanvas.width=zt,this.packCanvas.height=zt,this.packCtx=this.packCanvas.getContext("2d")}return be(r,[{key:"renderAttachment",value:function(t,e,a){var i=this,s="".concat(t,":").concat(e);if(!(this.cache.has(s)||this.pending.has(s))){var o=this.renderers[e];if(o){var l=o(a);if(l){this.pending.add(s);var u=a.pixelRatio;Promise.resolve(l).then((function(){var d=Vt(je().m(function c(h){var g;return je().w(function(v){for(;;)switch(v.n){case 0:if(i.pending.has(s)){v.n=1;break}return v.a(2);case 1:if(i.pending.delete(s),h){v.n=2;break}return v.a(2);case 2:return v.n=3,eh(h,u);case 3:if(g=v.v,!(!g||g.width===0||g.height===0)){v.n=4;break}return v.a(2);case 4:i.cache.set(s,{image:g,width:g.width,height:g.height}),i.dirty=!0,i.scheduleRender();case 5:return v.a(2)}},c)}));return function(c){return d.apply(this,arguments)}})())}}}}},{key:"regenerateAtlas",value:function(){if(this.dirty){this.dirty=!1;var t=[];if(this.cache.forEach(function(u,d){t.push({key:d,width:u.width,height:u.height,draw:function(h,g,v){h.drawImage(u.image,g,v)}})}),t.length===0){this.atlas={},this.deleteGLTexture();return}var e={x:0,y:0,rowHeight:0,maxRowWidth:0};this.packCtx.clearRect(0,0,zt,zt);var a=Xc(t,this.packCtx,e),i=a.atlas,s=a.remaining;this.atlas=i,s.length>0&&console.warn("Sigma: ".concat(s.length," label attachment(s) could not fit in the ").concat(zt,"x").concat(zt," atlas and will not be rendered.")),this.deleteGLTexture();var o=this.gl,l=o.createTexture();o.activeTexture(o.TEXTURE0+ma),o.bindTexture(o.TEXTURE_2D,l),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),o.texImage2D(o.TEXTURE_2D,0,o.RGBA,o.RGBA,o.UNSIGNED_BYTE,this.packCanvas),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),this.glTexture=l}}},{key:"bindTexture",value:function(t){if(this.glTexture){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.glTexture)}}},{key:"getEntry",value:function(t,e){var a="".concat(t,":").concat(e);return this.atlas[a]||null}},{key:"invalidateNode",value:function(t){var e="".concat(t,":"),a=$(this.cache.keys()),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;s.startsWith(e)&&(this.cache.delete(s),this.dirty=!0)}}catch(d){a.e(d)}finally{a.f()}var o=$(this.pending),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;u.startsWith(e)&&this.pending.delete(u)}}catch(d){o.e(d)}finally{o.f()}}},{key:"restore",value:function(){this.glTexture=null,this.dirty=!0}},{key:"clear",value:function(){this.cache.clear(),this.pending.clear(),this.atlas={},this.dirty=!0,this.deleteGLTexture()}},{key:"kill",value:function(){this.clear(),this.packCanvas=null,this.packCtx=null,this.gl=null}},{key:"deleteGLTexture",value:function(){this.glTexture&&(this.gl.deleteTexture(this.glTexture),this.glTexture=null)}}])})(),ci=(function(){function r(n){me(this,r),I(this,"buckets",new Map),I(this,"keyDepth",new Map);var t=$(n),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;this.buckets.set(a,new Set)}}catch(i){t.e(i)}finally{t.f()}}return be(r,[{key:"has",value:function(t){return this.keyDepth.has(t)}},{key:"getBucket",value:function(t){return this.buckets.get(t)}},{key:"set",value:function(t,e){var a,i=this.keyDepth.get(t);if(i!==e){var s=this.buckets.get(e);if(!s)throw new Error('Sigma: "'.concat(e,'" is not a declared depth layer'));i!==void 0&&((a=this.buckets.get(i))===null||a===void 0||a.delete(t)),s.add(t),this.keyDepth.set(t,e)}}},{key:"remove",value:function(t){var e=this.keyDepth.get(t);e!==void 0&&(this.buckets.get(e).delete(t),this.keyDepth.delete(t))}},{key:"clearAll",value:function(){var t=$(this.buckets.values()),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;a.clear()}}catch(i){t.e(i)}finally{t.f()}this.keyDepth.clear()}},{key:"getSorted",value:function(t,e){var a=this.buckets.get(t);return!a||a.size===0?[]:ce(a).sort(function(i,s){return e(i)-e(s)})}}])})(),nh=(function(r){function n(t,e){return me(this,n),Ie(this,n,[t,2,e])}return Fe(n,r),be(n,[{key:"updateNode",value:function(e,a,i,s,o,l,u,d){var c=this.indexMap.get(e);if(c===void 0)throw new Error('Node "'.concat(e,'" not allocated in NodeDataTexture'));var h=Ct(d),g=Ee(h,4),v=g[0],b=g[1],m=g[2],f=g[3],x=c*2*4;this.data[x]=a,this.data[x+1]=i,this.data[x+2]=s,this.data[x+3]=o,this.data[x+4]=l,this.data[x+5]=u,this.data[x+6]=v*65536+b*256+m,this.data[x+7]=f/255,this.markDirty(c)}}])})(va),rh=1024,ah=1.5,hi=(function(){function r(n,t){var e;if(me(this,r),I(this,"texture",null),I(this,"framebuffer",null),!n.getExtension("EXT_color_buffer_float"))throw new Error("sigma: EXT_color_buffer_float is required for label/edge placement but is unavailable in this WebGL2 context.");this.gl=n,this.maxTextureSize=n.getParameter(n.MAX_TEXTURE_SIZE),this.channels=t.channels,this.capacity=this.roundUpToPowerOfTwo((e=t.initialCapacity)!==null&&e!==void 0?e:rh);var a=this.computeDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.create()}return be(r,[{key:"roundUpToPowerOfTwo",value:function(t){return Math.pow(2,Math.ceil(Math.log2(Math.max(1,t))))}},{key:"computeDimensions",value:function(t){var e=Math.min(t,this.maxTextureSize),a=Math.ceil(t/e);return{width:e,height:a}}},{key:"create",value:function(){var t=this.gl,e=this.channels===1?t.R32F:t.RGBA32F,a=this.channels===1?t.RED:t.RGBA;if(this.texture=t.createTexture(),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture),t.texImage2D(t.TEXTURE_2D,0,e,this.textureWidth,this.textureHeight,0,a,t.FLOAT,null),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),this.framebuffer=t.createFramebuffer(),t.bindFramebuffer(t.FRAMEBUFFER,this.framebuffer),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,this.texture,0),t.checkFramebufferStatus(t.FRAMEBUFFER)!==t.FRAMEBUFFER_COMPLETE)throw new Error("sigma: float framebuffer for frame-pass placement is incomplete.");t.bindFramebuffer(t.FRAMEBUFFER,null),t.bindTexture(t.TEXTURE_2D,null)}},{key:"ensureCapacity",value:function(t){if(!(t<=this.capacity)){var e=this.gl;this.capacity=this.roundUpToPowerOfTwo(Math.ceil(t*ah));var a=this.computeDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.texture&&e.deleteTexture(this.texture),this.framebuffer&&e.deleteFramebuffer(this.framebuffer),this.create()}}},{key:"bindAsRenderTarget",value:function(){var t=this.gl;t.bindFramebuffer(t.FRAMEBUFFER,this.framebuffer),t.viewport(0,0,this.textureWidth,this.textureHeight)}},{key:"bind",value:function(t){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.texture)}},{key:"getTexture",value:function(){return this.texture}},{key:"getTextureWidth",value:function(){return this.textureWidth}},{key:"getTextureHeight",value:function(){return this.textureHeight}},{key:"restore",value:function(){this.gl.getExtension("EXT_color_buffer_float"),this.create()}},{key:"kill",value:function(){var t=this.gl;this.texture&&(t.deleteTexture(this.texture),this.texture=null),this.framebuffer&&(t.deleteFramebuffer(this.framebuffer),this.framebuffer=null)}}])})(),ih=(function(r){function n(t,e){return me(this,n),Ie(this,n,[t,2,e])}return Fe(n,r),be(n,[{key:"updateEdge",value:function(e,a,i,s,o,l){var u=arguments.length>6&&arguments[6]!==void 0?arguments[6]:0,d=arguments.length>7&&arguments[7]!==void 0?arguments[7]:0,c=arguments.length>8&&arguments[8]!==void 0?arguments[8]:0,h=this.indexMap.get(e);if(h===void 0)throw new Error('Edge "'.concat(e,'" not allocated in EdgeDataTexture'));var g=h*this.TEXELS_PER_ITEM*4;this.data[g+0]=a,this.data[g+1]=i,this.data[g+2]=s,this.data[g+3]=0,this.data[g+4]=o,this.data[g+5]=l,this.data[g+6]=u,this.data[g+7]=(d&15)<<4|c&15,this.markDirty(h)}}])})(va);function oh(r,n){if(r==null)return{};var t={};for(var e in r)if({}.hasOwnProperty.call(r,e)){if(n.indexOf(e)!==-1)continue;t[e]=r[e]}return t}function fi(r,n){if(r==null)return{};var t,e,a=oh(r,n);if(Object.getOwnPropertySymbols){var i=Object.getOwnPropertySymbols(r);for(e=0;e<i.length;e++)t=i[e],n.indexOf(t)===-1&&{}.propertyIsEnumerable.call(r,t)&&(a[t]=r[t])}return a}var sh=["factor"],lh=["factor"],gi=1.5,yr={x:.5,y:.5,angle:0,ratio:1},vi=(function(r){function n(){var t;me(this,n);for(var e=arguments.length,a=new Array(e),i=0;i<e;i++)a[i]=arguments[i];return t=Ie(this,n,[].concat(a)),I(t,"minRatio",null),I(t,"maxRatio",null),I(t,"enabled",!0),I(t,"enabledZooming",!0),I(t,"enabledPanning",!0),I(t,"enabledRotation",!0),I(t,"constrainState",null),I(t,"state",K({},yr)),I(t,"previousState",K({},yr)),I(t,"nextFrame",null),I(t,"currentAnimationFrom",null),I(t,"currentAnimationTo",null),I(t,"animationCallback",null),t}return Fe(n,r),be(n,[{key:"x",get:function(){return this.state.x}},{key:"y",get:function(){return this.state.y}},{key:"angle",get:function(){return this.state.angle}},{key:"ratio",get:function(){return this.state.ratio}},{key:"getState",value:function(){return K({},this.state)}},{key:"getPreviousState",value:function(){return K({},this.previousState)}},{key:"getBoundedRatio",value:function(e){var a=e;return typeof this.minRatio=="number"&&(a=Math.max(a,this.minRatio)),typeof this.maxRatio=="number"&&(a=Math.min(a,this.maxRatio)),a}},{key:"validateState",value:function(e){var a=this.getState();return this.enabledPanning&&typeof e.x=="number"&&(a.x=e.x),this.enabledPanning&&typeof e.y=="number"&&(a.y=e.y),this.enabledZooming&&typeof e.ratio=="number"&&(a.ratio=this.getBoundedRatio(e.ratio)),this.enabledRotation&&typeof e.angle=="number"&&(a.angle=e.angle),this.constrainState?this.constrainState(a):a}},{key:"isAnimating",value:function(){return this.nextFrame!==null}},{key:"setState",value:function(e){if(!this.enabled)return this;var a=this.validateState(e);return qu(this.state,a)?this:(this.previousState=this.state,this.state=a,this.emit("updated",this.getState()),this)}},{key:"updateState",value:function(e){return this.setState(e(this.getState())),this}},{key:"animate",value:function(e,a){var i=this;return this.enabled?new Promise(function(s){return i.runAnimation(e,K(K({},Ku),a),s)}):Promise.resolve()}},{key:"cancelAnimation",value:function(){return this.nextFrame!==null&&(cancelAnimationFrame(this.nextFrame),this.nextFrame=null),this.resolveAnimation(),this.emitAnimationEnd(!1),this}},{key:"zoomIn",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},a=e.factor,i=a===void 0?gi:a,s=fi(e,sh);return this.animate({ratio:this.ratio/i},s)}},{key:"zoomOut",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},a=e.factor,i=a===void 0?gi:a,s=fi(e,lh);return this.animate({ratio:this.ratio*i},s)}},{key:"reset",value:function(e){return this.animate(yr,e)}},{key:"runAnimation",value:function(e,a,i){var s=this,o=Lo(a.easing),l=Date.now(),u=this.getState(),d=this.validateState(e),c=function(){if(!s.enabled){s.cancelAnimation();return}var g=a.duration>0?(Date.now()-l)/a.duration:1;if(g>=1){s.nextFrame=null,s.setState(d),s.resolveAnimation(),s.emitAnimationEnd(!0);return}var v=o(g);s.setState({x:u.x+(d.x-u.x)*v,y:u.y+(d.y-u.y)*v,angle:u.angle+(d.angle-u.angle)*v,ratio:u.ratio+(d.ratio-u.ratio)*v}),s.nextFrame=requestAnimationFrame(c)};this.cancelAnimation(),this.currentAnimationFrom=u,this.currentAnimationTo=d,this.animationCallback=i,this.emit("animationStart",{from:u,to:d}),c()}},{key:"resolveAnimation",value:function(){var e=this.animationCallback;this.animationCallback=null,e&&e()}},{key:"emitAnimationEnd",value:function(e){var a=this.currentAnimationFrom,i=this.currentAnimationTo;!a||!i||(this.currentAnimationFrom=null,this.currentAnimationTo=null,this.emit("animationEnd",{from:a,to:i,completed:e}))}}],[{key:"from",value:function(e){var a=new n;return a.setState(e)}}])})(la);function Ue(r,n){var t=n.getBoundingClientRect();return{x:r.clientX-t.left,y:r.clientY-t.top}}function at(r,n){var t=K(K({},Ue(r,n)),{},{sigmaDefaultPrevented:!1,preventSigmaDefault:function(){t.sigmaDefaultPrevented=!0},original:r});return t}function St(r){var n="x"in r?r:K(K({},r.touches[0]||r.previousTouches[0]),{},{original:r.original,sigmaDefaultPrevented:r.sigmaDefaultPrevented,preventSigmaDefault:function(){r.sigmaDefaultPrevented=!0,n.sigmaDefaultPrevented=!0}});return n}function uh(r,n){var t=at(r,n);return t.delta=ls(r),t}var dh=2;function Un(r){for(var n=[],t=0,e=Math.min(r.length,dh);t<e;t++)n.push(r[t]);return n}function un(r,n,t){var e={touches:Un(r.touches).map(function(a){return Ue(a,t)}),previousTouches:n.map(function(a){return Ue(a,t)}),sigmaDefaultPrevented:!1,preventSigmaDefault:function(){e.sigmaDefaultPrevented=!0},original:r};return e}function ls(r){if(typeof r.deltaY<"u")return r.deltaY*-3/360;if(typeof r.detail<"u")return r.detail/-9;throw new Error("Captor: could not extract delta from event.")}var us=(function(r){function n(t,e){var a;return me(this,n),a=Ie(this,n),a.container=t,a.renderer=e,a}return Fe(n,r),be(n)})(la),ch=["doubleClickTimeout","doubleClickZoomingDuration","doubleClickZoomingRatio","dragTimeout","draggedEventsTolerance","enableCameraMouseRotation","gestureTarget","inertiaDuration","inertiaRatio","zoomDuration","zoomingRatio"],hh=ch.reduce(function(r,n){return K(K({},r),{},I({},n,ua[n]))},{});function dn(r){return r instanceof PointerEvent&&r.pointerType==="touch"}var fh=(function(r){function n(t,e){var a;return me(this,n),a=Ie(this,n,[t,e]),I(a,"enabled",!0),I(a,"draggedEvents",0),I(a,"downStartTime",null),I(a,"lastMouseX",null),I(a,"lastMouseY",null),I(a,"isMouseDown",!1),I(a,"isMoving",!1),I(a,"isPanningStage",!1),I(a,"movingTimeout",null),I(a,"startCameraState",null),I(a,"clicks",0),I(a,"doubleClickTimeout",null),I(a,"isRightMouseDown",!1),I(a,"startRotationAngle",null),I(a,"startCameraAngle",null),I(a,"currentWheelDirection",0),I(a,"lastWheelAnimationId",0),I(a,"settings",hh),a.handleRightClick=a.handleRightClick.bind(a),a.handleDown=a.handleDown.bind(a),a.handleUp=a.handleUp.bind(a),a.handleMove=a.handleMove.bind(a),a.handleWheel=a.handleWheel.bind(a),a.handleLeave=a.handleLeave.bind(a),a.handleEnter=a.handleEnter.bind(a),t.addEventListener("contextmenu",a.handleRightClick,{capture:!1}),t.addEventListener("pointerdown",a.handleDown,{capture:!1}),t.addEventListener("wheel",a.handleWheel,{capture:!1,passive:!1}),t.addEventListener("pointerleave",a.handleLeave,{capture:!1}),t.addEventListener("pointerenter",a.handleEnter,{capture:!1}),document.addEventListener("pointermove",a.handleMove,{capture:!1}),document.addEventListener("pointerup",a.handleUp,{capture:!1}),a}return Fe(n,r),be(n,[{key:"kill",value:function(){var e=this.container;e.removeEventListener("contextmenu",this.handleRightClick),e.removeEventListener("pointerdown",this.handleDown),e.removeEventListener("wheel",this.handleWheel),e.removeEventListener("pointerleave",this.handleLeave),e.removeEventListener("pointerenter",this.handleEnter),document.removeEventListener("pointermove",this.handleMove),document.removeEventListener("pointerup",this.handleUp)}},{key:"handleClick",value:function(e){var a=this;if(this.enabled){if(this.clicks++,this.clicks===2)return this.clicks=0,typeof this.doubleClickTimeout=="number"&&(clearTimeout(this.doubleClickTimeout),this.doubleClickTimeout=null),this.handleDoubleClick(e);setTimeout(function(){a.clicks=0,a.doubleClickTimeout=null},this.settings.doubleClickTimeout),this.draggedEvents<this.settings.draggedEventsTolerance&&this.emit("click",at(e,this.container))}}},{key:"handleRightClick",value:function(e){this.enabled&&(this.settings.enableCameraMouseRotation&&e.preventDefault(),this.emit("rightClick",at(e,this.container)))}},{key:"handleDoubleClick",value:function(e){if(this.enabled){e.preventDefault(),e.stopPropagation();var a=at(e,this.container);if(this.emit("doubleClick",a),!a.sigmaDefaultPrevented){var i=this.renderer.getCamera(),s=i.getBoundedRatio(i.getState().ratio/this.settings.doubleClickZoomingRatio);i.animate(this.renderer.getViewportZoomedState(Ue(e,this.container),s),{easing:"quadraticInOut",duration:this.settings.doubleClickZoomingDuration})}}}},{key:"handleDown",value:function(e){if(!(!this.enabled||dn(e))){if(e.button===0){this.startCameraState=this.renderer.getCamera().getState();var a=Ue(e,this.container),i=a.x,s=a.y;this.lastMouseX=i,this.lastMouseY=s,this.draggedEvents=0,this.downStartTime=Date.now(),this.isMouseDown=!0}if(e.button===2&&this.settings.enableCameraMouseRotation){var o=Ue(e,this.container),l=o.x,u=o.y,d=this.container.offsetWidth/2,c=this.container.offsetHeight/2;this.startRotationAngle=Math.atan2(u-c,l-d),this.startCameraAngle=this.renderer.getCamera().getState().angle,this.isRightMouseDown=!0}this.emit("mousedown",at(e,this.container))}}},{key:"handleUp",value:function(e){var a=this;if(!(!this.enabled||dn(e)||!this.isMouseDown&&!this.isRightMouseDown)){if(this.isRightMouseDown){this.isRightMouseDown=!1,this.startRotationAngle=null,this.startCameraAngle=null,this.emit("mouseup",at(e,this.container));return}var i=this.renderer.getCamera();this.isMouseDown=!1,this.isPanningStage&&(this.isPanningStage=!1,this.renderer._setPanning(!1)),typeof this.movingTimeout=="number"&&(clearTimeout(this.movingTimeout),this.movingTimeout=null);var s=Ue(e,this.container),o=s.x,l=s.y,u=i.getState(),d=i.getPreviousState();this.isMoving?i.animate({x:u.x+this.settings.inertiaRatio*(u.x-d.x),y:u.y+this.settings.inertiaRatio*(u.y-d.y)},{duration:this.settings.inertiaDuration,easing:"quadraticOut"}):(this.lastMouseX!==o||this.lastMouseY!==l)&&i.setState({x:u.x,y:u.y}),this.isMoving=!1,setTimeout(function(){var c=a.draggedEvents>0;a.draggedEvents=0;var h=a.renderer.getSetting("hideEdgesOnMove")||a.renderer.getSetting("hideLabelsOnMove");c&&h&&a.renderer.refresh()},0),this.emit("mouseup",at(e,this.container)),(e.target===this.container||e.composedPath()[0]===this.container)&&this.handleClick(e)}}},{key:"handleMove",value:function(e){var a=this;if(!(!this.enabled||dn(e))){var i=at(e,this.container);if(this.emit("mousemovebody",i),(e.target===this.container||e.composedPath()[0]===this.container)&&this.emit("mousemove",i),this.isMouseDown&&this.draggedEvents++,!i.sigmaDefaultPrevented){if(this.isMouseDown){this.isMoving=!0,typeof this.movingTimeout=="number"&&clearTimeout(this.movingTimeout),this.movingTimeout=window.setTimeout(function(){a.movingTimeout=null,a.isMoving=!1},this.settings.dragTimeout);var s=this.renderer.getCamera(),o=Ue(e,this.container),l=o.x,u=o.y,d=this.renderer.viewportToFramedGraph({x:this.lastMouseX,y:this.lastMouseY}),c=this.renderer.viewportToFramedGraph({x:l,y:u}),h=d.x-c.x,g=d.y-c.y,v=s.getState(),b=v.x+h,m=v.y+g;this.isPanningStage||(this.isPanningStage=!0,this.renderer._setPanning(!0)),s.setState({x:b,y:m}),this.lastMouseX=l,this.lastMouseY=u,e.preventDefault(),e.stopPropagation()}if(this.isRightMouseDown){var f=Ue(e,this.container),x=f.x,y=f.y,p=this.container.offsetWidth/2,_=this.container.offsetHeight/2,T=Math.atan2(y-_,x-p),w=T-this.startRotationAngle,E=this.renderer.getCamera();E.setState({angle:this.startCameraAngle+w}),e.preventDefault(),e.stopPropagation()}}}}},{key:"handleLeave",value:function(e){dn(e)||this.emit("mouseleave",at(e,this.container))}},{key:"handleEnter",value:function(e){dn(e)||this.emit("mouseenter",at(e,this.container))}},{key:"handleWheel",value:function(e){var a=this,i=this.renderer.getCamera();if(!(!this.enabled||!i.enabledZooming)){var s=uh(e,this.container);if(this.emit("wheel",s),!s.sigmaDefaultPrevented){var o=this.settings.gestureTarget;if(o!=="page"){if(o==="shared"&&!e.ctrlKey&&!e.metaKey){this.renderer._showGestureHint("wheel");return}var l=ls(e);if(l){e.preventDefault(),e.stopPropagation();var u=i.getState().ratio,d=l>0?1/this.settings.zoomingRatio:this.settings.zoomingRatio,c=i.getBoundedRatio(u*d),h=l>0?1:-1,g=Date.now();if(u!==c&&!(this.currentWheelDirection===h&&this.lastWheelTriggerTime&&g-this.lastWheelTriggerTime<this.settings.zoomDuration/5)){var v=++this.lastWheelAnimationId;i.animate(this.renderer.getViewportZoomedState(Ue(e,this.container),c),{easing:"quadraticOut",duration:this.settings.zoomDuration}).then(function(){a.lastWheelAnimationId===v&&(a.currentWheelDirection=0)}),this.currentWheelDirection=h,this.lastWheelTriggerTime=g}}}}}}},{key:"setSettings",value:function(e){this.settings=e}}])})(us),gh=["dragTimeout","gestureTarget","inertiaDuration","inertiaRatio","doubleClickTimeout","doubleClickZoomingRatio","doubleClickZoomingDuration","tapMoveTolerance"],vh=gh.reduce(function(r,n){return K(K({},r),{},I({},n,ua[n]))},{}),ph=(function(r){function n(t,e){var a;return me(this,n),a=Ie(this,n,[t,e]),I(a,"enabled",!0),I(a,"isMoving",!1),I(a,"hasMoved",!1),I(a,"isPanningStage",!1),I(a,"isZoomingStage",!1),I(a,"touchMode",0),I(a,"startTouchesPositions",[]),I(a,"lastTouches",[]),I(a,"lastTap",null),I(a,"settings",vh),a.handleStart=a.handleStart.bind(a),a.handleLeave=a.handleLeave.bind(a),a.handleMove=a.handleMove.bind(a),t.addEventListener("touchstart",a.handleStart,{capture:!1}),t.addEventListener("touchcancel",a.handleLeave,{capture:!1}),document.addEventListener("touchend",a.handleLeave,{capture:!1,passive:!1}),document.addEventListener("touchmove",a.handleMove,{capture:!1,passive:!1}),a}return Fe(n,r),be(n,[{key:"kill",value:function(){var e=this.container;e.removeEventListener("touchstart",this.handleStart),e.removeEventListener("touchcancel",this.handleLeave),document.removeEventListener("touchend",this.handleLeave),document.removeEventListener("touchmove",this.handleMove)}},{key:"getDimensions",value:function(){return{width:this.container.offsetWidth,height:this.container.offsetHeight}}},{key:"doesCapture",value:function(e){var a=this.settings.gestureTarget;return a==="graph"?!0:a==="page"?!1:e>=2}},{key:"syncStageFlags",value:function(){var e=this.touchMode===1&&this.hasMoved,a=this.touchMode===2;e!==this.isPanningStage&&(this.isPanningStage=e,this.renderer._setPanning(e)),a!==this.isZoomingStage&&(this.isZoomingStage=a,this.renderer._setZooming(a))}},{key:"handleStart",value:function(e){var a=this;if(this.enabled){var i=Un(e.touches);if(this.touchMode=i.length,this.startCameraState=this.renderer.getCamera().getState(),this.startTouchesPositions=i.map(function(g){return Ue(g,a.container)}),this.touchMode===2){var s=Ee(this.startTouchesPositions,2),o=s[0],l=o.x,u=o.y,d=s[1],c=d.x,h=d.y;this.startTouchesAngle=Math.atan2(h-u,c-l),this.startTouchesDistance=Math.sqrt(Math.pow(c-l,2)+Math.pow(h-u,2))}this.syncStageFlags(),this.emit("touchdown",un(e,this.lastTouches,this.container)),this.lastTouches=i,this.lastTouchesPositions=this.startTouchesPositions,e.cancelable&&(this.doesCapture(e.touches.length)||this.renderer._hasNodeDrag())&&e.preventDefault()}}},{key:"handleLeave",value:function(e){if(!(!this.enabled||!this.startTouchesPositions.length)){switch(e.cancelable&&this.doesCapture(this.touchMode)&&e.preventDefault(),this.movingTimeout&&(this.isMoving=!1,clearTimeout(this.movingTimeout)),this.touchMode){case 2:if(e.touches.length===1){this.handleStart(e);break}case 1:if(this.isMoving){var a=this.renderer.getCamera(),i=a.getState(),s=a.getPreviousState();a.animate({x:i.x+this.settings.inertiaRatio*(i.x-s.x),y:i.y+this.settings.inertiaRatio*(i.y-s.y)},{duration:this.settings.inertiaDuration,easing:"quadraticOut"})}this.hasMoved=!1,this.isMoving=!1,this.touchMode=0;break}if(this.syncStageFlags(),this.emit("touchup",un(e,this.lastTouches,this.container)),!e.touches.length){var o=Ue(this.lastTouches[0],this.container),l=this.startTouchesPositions[0],u=Math.pow(o.x-l.x,2)+Math.pow(o.y-l.y,2);if(!e.touches.length&&u<Math.pow(this.settings.tapMoveTolerance,2))if(this.lastTap&&Date.now()-this.lastTap.time<this.settings.doubleClickTimeout){var d=un(e,this.lastTouches,this.container);if(this.emit("doubletap",d),this.lastTap=null,!d.sigmaDefaultPrevented&&this.settings.gestureTarget!=="page"){var c=this.renderer.getCamera(),h=c.getBoundedRatio(c.getState().ratio/this.settings.doubleClickZoomingRatio);c.animate(this.renderer.getViewportZoomedState(o,h),{easing:"quadraticInOut",duration:this.settings.doubleClickZoomingDuration})}}else{var g=un(e,this.lastTouches,this.container);this.emit("tap",g),this.lastTap={time:Date.now(),position:g.touches[0]||g.previousTouches[0]}}}this.lastTouches=Un(e.touches),this.startTouchesPositions=[]}}},{key:"handleMove",value:function(e){var a=this;if(!(!this.enabled||!this.startTouchesPositions.length)){var i=this.doesCapture(e.touches.length);i&&e.preventDefault();var s=Un(e.touches),o=s.map(function(j){return Ue(j,a.container)}),l=this.lastTouches;this.lastTouches=s,this.lastTouchesPositions=o;var u=un(e,l,this.container);if(this.emit("touchmove",u),!u.sigmaDefaultPrevented&&(this.hasMoved||(this.hasMoved=o.some(function(j,U){var X=a.startTouchesPositions[U];return X&&(j.x!==X.x||j.y!==X.y)})),!!this.hasMoved)){if(!i){this.settings.gestureTarget==="shared"&&this.renderer._showGestureHint("touch");return}this.isMoving=!0,this.syncStageFlags(),this.movingTimeout&&clearTimeout(this.movingTimeout),this.movingTimeout=window.setTimeout(function(){a.isMoving=!1},this.settings.dragTimeout);var d=this.renderer.getCamera(),c=this.startCameraState,h=this.renderer.getSetting("stagePadding");switch(this.touchMode){case 1:{var g=this.renderer.viewportToFramedGraph((this.startTouchesPositions||[])[0]),v=g.x,b=g.y,m=this.renderer.viewportToFramedGraph(o[0]),f=m.x,x=m.y;d.setState({x:c.x+v-f,y:c.y+b-x});break}case 2:{var y={x:.5,y:.5,angle:0,ratio:1},p=o[0],_=p.x,T=p.y,w=o[1],E=w.x,D=w.y,R=Math.atan2(D-T,E-_)-this.startTouchesAngle,G=Math.hypot(D-T,E-_)/this.startTouchesDistance,C=d.getBoundedRatio(c.ratio/G);y.ratio=C,y.angle=c.angle+R;var S=this.getDimensions(),F=this.renderer.viewportToFramedGraph((this.startTouchesPositions||[])[0],{cameraState:c}),z=Math.min(S.width,S.height)-2*h,P=z/S.width,A=z/S.height,k=C/z,N=_-z/2/P,M=T-z/2/A,V=_o({x:N,y:M},y.angle);N=V.x,M=V.y,y.x=F.x-N*k,y.y=F.y+M*k,d.setState(y);break}}}}}},{key:"setSettings",value:function(e){this.settings=e}}])})(us),mh=(function(){function r(n,t,e,a){me(this,r),I(this,"pendingNode",null),I(this,"session",null),this.graph=n,this.viewportToGraph=t,this.setNodesState=e,this.emit=a}return be(r,[{key:"start",value:function(t,e,a,i,s){var o=a(t),l=!1;if(this.emit("nodeDragStart",{node:t,allDraggedNodes:o,event:e,preventSigmaDefault:function(){l=!0}}),l)return!1;var u=new Map,d=$(o),c;try{for(d.s();!(c=d.n()).done;){var h=c.value;u.set(h,{x:this.graph.getNodeAttribute(h,i),y:this.graph.getNodeAttribute(h,s)})}}catch(g){d.e(g)}finally{d.f()}return this.session={node:t,allNodes:o,startPosition:this.viewportToGraph(e),startNodePositions:u,xAttr:i,yAttr:s},this.setNodesState(o,{isDragged:!0}),!0}},{key:"applyMove",value:function(t,e){var a=this.session,i=a.allNodes,s=a.startNodePositions,o=a.startPosition,l=a.xAttr,u=a.yAttr,d=this.viewportToGraph(t),c={x:d.x-o.x,y:d.y-o.y},h=$(i),g;try{for(h.s();!(g=h.n()).done;){var v=g.value,b=s.get(v);if(!(!b||!this.graph.hasNode(v))){var m={x:b.x+c.x,y:b.y+c.y};e?this.graph.mergeNodeAttributes(v,e(m,v)):(this.graph.setNodeAttribute(v,l,m.x),this.graph.setNodeAttribute(v,u,m.y))}}}catch(f){h.e(f)}finally{h.f()}}},{key:"end",value:function(){if(this.pendingNode=null,!this.session)return null;var t=this.session,e=t.node,a=t.allNodes;return this.setNodesState(a,{isDragged:!1}),this.session=null,{node:e,allNodes:a}}},{key:"removeNode",value:function(t){t===this.pendingNode&&(this.pendingNode=null),this.session&&(this.session.node===t?(this.setNodesState(this.session.allNodes,{isDragged:!1}),this.session=null):this.session.allNodes.includes(t)&&(this.session.allNodes=this.session.allNodes.filter(function(e){return e!==t}),this.session.startNodePositions.delete(t)))}},{key:"clear",value:function(){this.pendingNode=null,this.session=null}}])})();function pi(r,n){return r<n?"".concat(r,"\0").concat(n):"".concat(n,"\0").concat(r)}var bh=(function(){function r(n,t){me(this,r),I(this,"groups",new Map),I(this,"edgeToGroupKey",new Map),this.graph=n,this.onGroupChanged=t}return be(r,[{key:"getGroupKey",value:function(t){return pi(this.graph.source(t),this.graph.target(t))}},{key:"sortGroup",value:function(t,e){var a=this,i=e.split("\0")[0];t.sort(function(s,o){var l=a.graph.source(s)===i||!a.graph.isDirected(s)?0:1,u=a.graph.source(o)===i||!a.graph.isDirected(o)?0:1;return l-u})}},{key:"register",value:function(t){var e=this.getGroupKey(t),a=this.groups.get(e);a||(a=[],this.groups.set(e,a)),a.includes(t)||a.push(t),this.edgeToGroupKey.set(t,e),a.length>1&&this.sortGroup(a,e),this.onGroupChanged(a,a.length)}},{key:"unregister",value:function(t){var e=this.edgeToGroupKey.get(t);if(e){this.edgeToGroupKey.delete(t);var a=this.groups.get(e);if(a){var i=a.indexOf(t);i!==-1&&a.splice(i,1),a.length===0?this.groups.delete(e):this.onGroupChanged(a,a.length)}}}},{key:"getGroup",value:function(t){var e,a=this.edgeToGroupKey.get(t);return a?(e=this.groups.get(a))!==null&&e!==void 0?e:[]:[]}},{key:"getSiblings",value:function(t){return this.getGroup(t).filter(function(e){return e!==t})}},{key:"rebuild",value:function(){var t=this;this.groups.clear(),this.edgeToGroupKey.clear(),this.graph.forEachEdge(function(l,u,d,c){var h=pi(d,c),g=t.groups.get(h);g||(g=[],t.groups.set(h,g)),g.push(l),t.edgeToGroupKey.set(l,h)});var e=$(this.groups),a;try{for(e.s();!(a=e.n()).done;){var i=Ee(a.value,2),s=i[0],o=i[1];o.length>1&&this.sortGroup(o,s),this.onGroupChanged(o,o.length)}}catch(l){e.e(l)}finally{e.f()}}},{key:"clear",value:function(){this.groups.clear(),this.edgeToGroupKey.clear()}}])})();function mi(r,n){var t;if(r===!1||r==="extend"||r==="separate")return r;var e=r[n];return e!==void 0?e:(t=r.default)!==null&&t!==void 0?t:!1}function bi(r){return r===!1?!1:r==="extend"||r==="separate"?!0:Object.values(r).some(function(n){return n==="extend"||n==="separate"})}function yi(r){return r==="separate"?!0:r===!1||r==="extend"?!1:r.default==="separate"?!0:Object.values(r).includes("separate")}var Me={node:{parent:null,eventSuffix:"Node",payloadKey:"node",isEnabled:function(){return!0},writesPickingThisFrame:function(){return!0},setHover:function(n,t,e){return n.setNodeState(t,{isHovered:e})},getCursor:function(n,t){var e;return(e=n.nodeDataCache[t])===null||e===void 0?void 0:e.cursor},isHitValid:function(n,t){var e;return((e=n.nodeDataCache[t])===null||e===void 0?void 0:e.visibility)!=="hidden"}},edge:{parent:null,eventSuffix:"Edge",payloadKey:"edge",isEnabled:function(n){return!!n.settings.enableEdgeEvents},writesPickingThisFrame:function(n){return!!n.settings.enableEdgeEvents},setHover:function(n,t,e){return n.setEdgeState(t,{isHovered:e})},getCursor:function(n,t){var e;return(e=n.edgeDataCache[t])===null||e===void 0?void 0:e.cursor}},nodeLabel:{parent:"node",eventSuffix:"NodeLabel",payloadKey:"node",isEnabled:function(n){return yi(n.settings.nodeLabelEvents)},writesPickingThisFrame:function(n){return bi(n.settings.nodeLabelEvents)},setHover:function(n,t,e){return n.setNodeState(t,{isLabelHovered:e})},getCursor:function(n,t){var e;return(e=n.nodeDataCache[t])===null||e===void 0?void 0:e.labelCursor},resolveForVerb:function(n,t,e){var a=mi(e.settings.nodeLabelEvents,t);return a===!1?null:a==="extend"?{kind:"node",key:n.key}:n}},edgeLabel:{parent:"edge",eventSuffix:"EdgeLabel",payloadKey:"edge",isEnabled:function(n){return yi(n.settings.edgeLabelEvents)},writesPickingThisFrame:function(n){return bi(n.settings.edgeLabelEvents)},setHover:function(n,t,e){return n.setEdgeState(t,{isLabelHovered:e})},getCursor:function(n,t){var e;return(e=n.edgeDataCache[t])===null||e===void 0?void 0:e.labelCursor},resolveForVerb:function(n,t,e){var a=mi(e.settings.edgeLabelEvents,t);return a===!1?null:a==="extend"?{kind:"edge",key:n.key}:n}}},kt=["node","edge","nodeLabel","edgeLabel"];function yh(){return{lookup:[null],idsByKind:{node:new Map,edge:new Map,nodeLabel:new Map,edgeLabel:new Map},nextId:1}}function Dt(r,n,t){var e;return(e=r.idsByKind[n].get(t))!==null&&e!==void 0?e:0}function Fn(r,n){var t=$(kt),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;if(a===n||Me[a].parent===n){var i=$(r.idsByKind[a].values()),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;r.lookup[o]=null}}catch(h){i.e(h)}finally{i.f()}r.idsByKind[a]=new Map}}}catch(h){t.e(h)}finally{t.f()}var l=1,u=$(kt),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;if(c===n)break;l+=r.idsByKind[c].size}}catch(h){u.e(h)}finally{u.f()}r.nextId=l}function xi(r,n,t){var e=r.nextId++;return r.idsByKind[n].set(t,e),r.lookup[e]={kind:n,key:t},e}function _i(r,n,t){for(var e=0,a=jn(n);e<a.length;e++){var i=a[e],s=r.idsByKind[i].get(t);s!==void 0&&(r.lookup[s]=null,r.idsByKind[i].delete(t))}}function xh(r,n){var t=$(kt),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;if(Me[a].parent!==null){var i=$(r.idsByKind[a].values()),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;r.lookup[o]=null}}catch(_){i.e(_)}finally{i.f()}r.idsByKind[a]=new Map}}}catch(_){t.e(_)}finally{t.f()}r.nextId=1;var l=$(kt),u;try{for(l.s();!(u=l.n()).done;){var d=u.value;if(Me[d].parent===null){var c=$(r.idsByKind[d].values()),h;try{for(c.s();!(h=c.n()).done;){var g=h.value;g>=r.nextId&&(r.nextId=g+1)}}catch(_){c.e(_)}finally{c.f()}}}}catch(_){l.e(_)}finally{l.f()}var v=$(kt),b;try{for(v.s();!(b=v.n()).done;){var m=b.value,f=Me[m];if(!(f.parent===null||!f.isEnabled(n))){var x=$(r.idsByKind[f.parent].keys()),y;try{for(x.s();!(y=x.n()).done;){var p=y.value;r.idsByKind[m].set(p,r.nextId),r.lookup[r.nextId]={kind:m,key:p},r.nextId++}}catch(_){x.e(_)}finally{x.f()}}}}catch(_){v.e(_)}finally{v.f()}}function _h(r,n){var t=$(kt),e;try{for(t.s();!(e=t.n()).done;){var a=e.value,i=r[a],s=n[a];if(i!==s){if(i.size!==s.size)return!1;var o=$(i),l;try{for(o.s();!(l=o.n()).done;){var u=Ee(l.value,2),d=u[0],c=u[1];if(s.get(d)!==c)return!1}}catch(h){o.e(h)}finally{o.f()}}}}catch(h){t.e(h)}finally{t.f()}return!0}function Ti(r,n,t){Me[n.kind].setHover(r,n.key,t)}function Th(r,n){return Me[n.kind].getCursor(r,n.key)}function pn(r,n){return"".concat(n).concat(Me[r].eventSuffix)}function mn(r,n){return K(K({},n),{},I({},Me[r.kind].payloadKey,r.key))}function Sh(r,n,t){var e=Me[n.kind].resolveForVerb;return e?e(n,t,r):n}function Eh(r,n){var t=Me[n.kind].isHitValid;return t?t(r,n.key):!0}function jn(r){return kt.filter(function(n){return n===r||Me[n].parent===r})}function ds(r,n,t){return n&&(n=Sh(r,n,t)),n&&!Eh(r,n)&&(n=null),n}function xr(r,n,t){var e=t==="wheel"?r.stateManager.hovered:r.getHitAtPosition(n);return ds(r,e,t)}function wh(r,n){return!r||!n?r===n:r.kind===n.kind&&r.key===n.key}function cs(r,n,t){var e={event:t,preventSigmaDefault:function(){return t.preventSigmaDefault()}},a=r.dragManager.session,i=a?{kind:"node",key:a.node}:ds(r,n,"enter"),s=r.stateManager,o=s.hovered;wh(o,i)||(o&&(Ti(r,o,!1),r.emit(pn(o.kind,"leave"),mn(o,e))),s.setHovered(i),i&&(Ti(r,i,!0),r.emit(pn(i.kind,"enter"),mn(i,e))),r.updateContainerCursor())}function Ah(r,n,t,e){e.handleResize=function(){return r.scheduleRefresh()},window.addEventListener("resize",e.handleResize),e.handleMove=function(i){r.hoverResolver.pointerMoved(St(i))},e.handleMoveBody=function(i){var s=St(i),o=r.dragManager;if(o.pendingNode&&!o.session){var l=r.nodeStyleAnalysis,u=l.xAttribute,d=l.yAttribute,c=r.settings;o.start(o.pendingNode,s,c.getDraggedNodes,u||"x",d||"y"),o.pendingNode=null}o.session&&(o.applyMove(s,r.settings.dragPositionToAttributes),r.emit("nodeDrag",{node:o.session.node,allDraggedNodes:o.session.allNodes,event:s}),s.preventSigmaDefault()),r.emit("moveBody",{event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}})},e.handleLeave=function(i){var s=St(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}};r.hoverResolver.pointerLeft(),cs(r,null,s),r.emit("leaveStage",o)},e.handleEnter=function(i){var s=St(i);r.emit("enterStage",{event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}})};var a=function(s){return function(o){var l=St(o),u={event:l,preventSigmaDefault:function(){return l.preventSigmaDefault()}},d=xr(r,l,s);if(d){r.emit(pn(d.kind,s),mn(d,u));return}r.emit("".concat(s,"Stage"),u)}};e.handleClick=a("click"),e.handleRightClick=a("rightClick"),e.handleDoubleClick=a("doubleClick"),e.handleWheel=a("wheel"),e.handleDown=function(i){var s=St(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}},l=xr(r,s,"down");if(l){l.kind==="node"&&r.settings.enableNodeDrag&&(r.dragManager.pendingNode=l.key),r.emit(pn(l.kind,"down"),mn(l,o));return}r.emit("downStage",o)},e.handleUp=function(i){var s=St(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}},l=r.dragManager.end();l&&r.emit("nodeDragEnd",K({node:l.node,allDraggedNodes:l.allNodes},o));var u=xr(r,s,"up");if(u){r.emit(pn(u.kind,"up"),mn(u,o));return}r.emit("upStage",o)},n.on("mousemove",e.handleMove),n.on("mousemovebody",e.handleMoveBody),n.on("click",e.handleClick),n.on("rightClick",e.handleRightClick),n.on("doubleClick",e.handleDoubleClick),n.on("wheel",e.handleWheel),n.on("mousedown",e.handleDown),n.on("mouseup",e.handleUp),n.on("mouseleave",e.handleLeave),n.on("mouseenter",e.handleEnter),t.on("touchdown",e.handleDown),t.on("touchdown",e.handleMove),t.on("touchup",e.handleUp),t.on("touchmove",e.handleMove),t.on("tap",e.handleClick),t.on("doubletap",e.handleDoubleClick),t.on("touchmove",e.handleMoveBody)}function Rh(r,n){var t=r.graph,e=new Set(["x","y","zIndex","type"]);n.eachNodeAttributesUpdatedGraphUpdate=function(a){var i,s=(i=a.hints)===null||i===void 0?void 0:i.attributes,o=!s||s.some(function(l){return e.has(l)});r.refresh({partialGraph:{nodes:t.nodes()},skipIndexation:!o,schedule:!0})},n.eachEdgeAttributesUpdatedGraphUpdate=function(a){var i,s=(i=a.hints)===null||i===void 0?void 0:i.attributes,o=s&&["zIndex","type"].some(function(l){return s?.includes(l)});r.refresh({partialGraph:{edges:t.edges()},skipIndexation:!o,schedule:!0})},n.addNodeGraphUpdate=function(a){r.refresh({partialGraph:{nodes:[a.key]},skipIndexation:!1,schedule:!0})},n.updateNodeGraphUpdate=function(a){r.refresh({partialGraph:{nodes:[a.key]},skipIndexation:!1,schedule:!0})},n.dropNodeGraphUpdate=function(a){r.removeNode(a.key),r.scheduleProcess()},n.addEdgeGraphUpdate=function(a){var i=a.key;r.markNodesDirty([a.source,a.target]),r.edgeGroups.register(i);var s=r.edgeGroups.getSiblings(i);r.refresh({partialGraph:{edges:[i].concat(ce(s))},schedule:!0})},n.updateEdgeGraphUpdate=function(a){r.refresh({partialGraph:{edges:[a.key]},skipIndexation:!1,schedule:!0})},n.dropEdgeGraphUpdate=function(a){var i=a.key;r.markNodesDirty([a.source,a.target]);var s=r.edgeGroups.getSiblings(i);r.edgeGroups.unregister(i),r.removeEdge(i);var o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;r.addEdge(u)}}catch(d){o.e(d)}finally{o.f()}r.scheduleProcess()},n.clearEdgesGraphUpdate=function(){r.clearEdgeState(),r.clearEdgeIndices(),r.refresh({schedule:!0})},n.clearGraphUpdate=function(){r.clearEdgeState(),r.clearNodeState(),r.clearEdgeIndices(),r.clearNodeIndices(),r.refresh({schedule:!0})},t.on("nodeAdded",n.addNodeGraphUpdate),t.on("nodeDropped",n.dropNodeGraphUpdate),t.on("nodeAttributesUpdated",n.updateNodeGraphUpdate),t.on("eachNodeAttributesUpdated",n.eachNodeAttributesUpdatedGraphUpdate),t.on("edgeAdded",n.addEdgeGraphUpdate),t.on("edgeDropped",n.dropEdgeGraphUpdate),t.on("edgeAttributesUpdated",n.updateEdgeGraphUpdate),t.on("eachEdgeAttributesUpdated",n.eachEdgeAttributesUpdatedGraphUpdate),t.on("edgesCleared",n.clearEdgesGraphUpdate),t.on("cleared",n.clearGraphUpdate)}function Dh(r,n){r.removeListener("nodeAdded",n.addNodeGraphUpdate),r.removeListener("nodeDropped",n.dropNodeGraphUpdate),r.removeListener("nodeAttributesUpdated",n.updateNodeGraphUpdate),r.removeListener("eachNodeAttributesUpdated",n.eachNodeAttributesUpdatedGraphUpdate),r.removeListener("edgeAdded",n.addEdgeGraphUpdate),r.removeListener("edgeDropped",n.dropEdgeGraphUpdate),r.removeListener("edgeAttributesUpdated",n.updateEdgeGraphUpdate),r.removeListener("eachEdgeAttributesUpdated",n.eachEdgeAttributesUpdatedGraphUpdate),r.removeListener("edgesCleared",n.clearEdgesGraphUpdate),r.removeListener("cleared",n.clearGraphUpdate)}var Ch={x:.5,y:.5,angle:0,ratio:1},kh=8,Lh=.001;function Ph(r){var n=r.coords,t=r.nodeData,e=r.dimensions,a=r.stagePadding,i=r.zoomToSizeRatioFunction,s=r.itemSizesReference,o=r.fitLabels,l=r.nodeLabelBox,u=Object.keys(n);if(!u.length)return r.extent;for(var d=i(1)||1,c=s==="positions",h=e.width,g=e.height,v=r.extent,b=0;b<kh;b++){for(var m=Br(v),f={width:v.x[1]-v.x[0]||1,height:v.y[1]-v.y[0]||1},x=At(Ch,e,f,a),y=Si(x,m({x:0,y:0}),h,g),p=Si(x,m({x:1,y:0}),h,g),_=Math.hypot(p.x-y.x,p.y-y.y)||1,T=1/0,w=-1/0,E=1/0,D=-1/0,R=0,G=u.length;R<G;R++){var C=u[R],S=t[C],F=S.size/d*(c?_:1),z=-F,P=F,A=-F,k=F;if(o){var N=l(S,F);N&&(N.minX<z&&(z=N.minX),N.maxX>P&&(P=N.maxX),N.minY<A&&(A=N.minY),N.maxY>k&&(k=N.maxY))}var M=n[C],V=M.x,j=M.y;T=Math.min(T,V+z/_),w=Math.max(w,V+P/_),E=Math.min(E,j-k/_),D=Math.max(D,j-A/_)}var U={x:[T,w],y:[E,D]},X=Math.max(U.x[1]-U.x[0],U.y[1]-U.y[0])||1,O=Math.max(Math.abs(U.x[0]-v.x[0]),Math.abs(U.x[1]-v.x[1]),Math.abs(U.y[0]-v.y[0]),Math.abs(U.y[1]-v.y[1]));if(v=U,O/X<Lh)break}return v}function Si(r,n,t,e){var a=bn(r,n);return{x:(1+a.x)*t/2,y:(1-a.y)*e/2}}var Ih=typeof navigator<"u"&&/Mac|iP(hone|ad|od)/.test(navigator.platform),Fh=1500,Nh=`.sigma-gesture-hint {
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
}`;function Ei(r){var n,t,e=yn("style");e.textContent=r,document.head.appendChild(e);var a=((n=(t=e.sheet)===null||t===void 0?void 0:t.cssRules.length)!==null&&n!==void 0?n:0)>0;return e.remove(),a}var Et=null;function Gh(){return Et===null&&(Et=Nh,Ei("@scope {}")&&(Et=`@scope {
`.concat(Et,`
}`)),Ei("@layer sigma-gesture-hint {}")&&(Et=`@layer sigma-gesture-hint {
`.concat(Et,`
}`))),Et}var zh=(function(){function r(n){me(this,r),I(this,"hideTimeout",null),this.styleElement=yn("style"),this.styleElement.textContent=Gh(),n.appendChild(this.styleElement),this.element=yn("div",{opacity:"0"},{class:"sigma-gesture-hint"}),n.appendChild(this.element)}return be(r,[{key:"show",value:function(t,e){var a=this,i=t==="touch"?e.sharedGestureTouchMessage:Ih?e.sharedGestureAppleWheelMessage:e.sharedGestureWheelMessage;i&&(this.element.textContent=i,this.element.style.opacity="1",typeof this.hideTimeout=="number"&&clearTimeout(this.hideTimeout),this.hideTimeout=window.setTimeout(function(){a.hideTimeout=null,a.element.style.opacity="0"},Fh))}},{key:"kill",value:function(){typeof this.hideTimeout=="number"&&clearTimeout(this.hideTimeout),this.styleElement.remove(),this.element.remove()}}])})(),Mh=(function(){function r(n){me(this,r),I(this,"readBuffer",null),I(this,"fence",null),I(this,"result",new Uint8Array(4)),I(this,"generation",0),I(this,"readGeneration",0),I(this,"lastEvent",null),I(this,"active",!1),I(this,"dirty",!1),I(this,"rafId",null),I(this,"killed",!1),this.options=n}return be(r,[{key:"pointerMoved",value:function(t){this.lastEvent=t,this.active=!0,!this.options.isRenderPending()&&this.request()}},{key:"pointerLeft",value:function(){this.active=!1,this.dirty=!1}},{key:"frameRendered",value:function(){this.request()}},{key:"invalidate",value:function(){this.generation++}},{key:"request",value:function(){if(!(this.killed||!this.active||!this.lastEvent)){if(this.fence){this.dirty=!0;return}this.startRead()}}},{key:"startRead",value:function(){var t=this.options,e=t.gl,a=t.getFrameBuffer,i=t.getPixelRatio,s=t.getDownSizingRatio;this.readGeneration=this.generation;var o=this.lastEvent,l=To(e,o.x,o.y,i(),s()),u=Ee(l,2),d=u[0],c=u[1];this.readBuffer||(this.readBuffer=e.createBuffer()),e.bindFramebuffer(e.FRAMEBUFFER,a()),e.bindBuffer(e.PIXEL_PACK_BUFFER,this.readBuffer),e.bufferData(e.PIXEL_PACK_BUFFER,4,e.STREAM_READ),e.readPixels(d,c,1,1,e.RGBA,e.UNSIGNED_BYTE,0),e.bindBuffer(e.PIXEL_PACK_BUFFER,null),e.bindFramebuffer(e.FRAMEBUFFER,null),this.fence=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0),e.flush(),this.schedulePoll(o)}},{key:"schedulePoll",value:function(t){var e=this;this.rafId=requestAnimationFrame(function(){e.rafId=null,e.poll(t)})}},{key:"poll",value:function(t){var e=this.options,a=e.gl,i=e.onIndex;if(!(this.killed||!this.fence)){var s=a.clientWaitSync(this.fence,0,0);if(s===a.TIMEOUT_EXPIRED){this.schedulePoll(t);return}if(a.deleteSync(this.fence),this.fence=null,s!==a.WAIT_FAILED&&this.readGeneration===this.generation){a.bindBuffer(a.PIXEL_PACK_BUFFER,this.readBuffer),a.getBufferSubData(a.PIXEL_PACK_BUFFER,0,this.result),a.bindBuffer(a.PIXEL_PACK_BUFFER,null);var o=Ee(this.result,4),l=o[0],u=o[1],d=o[2],c=o[3];this.active&&i(wo(l,u,d,c),t)}this.dirty&&(this.dirty=!1,this.active&&this.lastEvent&&!this.options.isRenderPending()&&this.startRead())}}},{key:"reset",value:function(){this.rafId!==null&&cancelAnimationFrame(this.rafId),this.rafId=null,this.fence=null,this.readBuffer=null,this.dirty=!1}},{key:"kill",value:function(){this.killed=!0,this.rafId!==null&&cancelAnimationFrame(this.rafId),this.rafId=null;var t=this.options.gl;this.fence&&t.deleteSync(this.fence),this.fence=null,this.readBuffer&&t.deleteBuffer(this.readBuffer),this.readBuffer=null}}])})(),wi=(function(){function r(n,t){me(this,r),this.key=n,this.size=t}return be(r,null,[{key:"compare",value:function(t,e){return t.size>e.size?-1:t.size<e.size||t.key>e.key?1:-1}}])})(),Nn=(function(){function r(){me(this,r),I(this,"width",0),I(this,"height",0),I(this,"cellSize",0),I(this,"columns",0),I(this,"rows",0),I(this,"cells",{})}return be(r,[{key:"resizeAndClear",value:function(t,e){this.width=t.width,this.height=t.height,this.cellSize=e,this.columns=Math.ceil(t.width/e),this.rows=Math.ceil(t.height/e),this.cells={}}},{key:"getIndex",value:function(t){var e=Math.floor(t.x/this.cellSize),a=Math.floor(t.y/this.cellSize);return a*this.columns+e}},{key:"add",value:function(t,e,a){var i=new wi(t,e),s=this.getIndex(a),o=this.cells[s];o||(o=[],this.cells[s]=o),o.push(i)}},{key:"organize",value:function(){for(var t in this.cells){var e=this.cells[t];e.sort(wi.compare)}}},{key:"getLabelsToDisplay",value:function(t,e,a){var i=this.cellSize*this.cellSize,s=i/t/t,o=s*e/i,l=Math.ceil(o),u=[];if(a)for(var d=Math.max(0,Math.floor(a.x1/this.cellSize)),c=Math.min(this.columns-1,Math.floor(a.x2/this.cellSize)),h=Math.max(0,Math.floor(a.y1/this.cellSize)),g=Math.min(this.rows-1,Math.floor(a.y2/this.cellSize)),v=h;v<=g;v++)for(var b=d;b<=c;b++){var m=v*this.columns+b,f=this.cells[m];if(f)for(var x=0;x<Math.min(l,f.length);x++)u.push(f[x].key)}else for(var y in this.cells)for(var p=this.cells[y],_=0;_<Math.min(l,p.length);_++)u.push(p[_].key);return u}}])})();function Wh(r){var n=r.graph,t=r.hoveredNode,e=r.highlightedNodes,a=r.displayedNodeLabels,i=new Set,s=new Set(e);t&&s.add(t);var o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;n.hasNode(u)&&n.forEachEdge(u,function(g){i.add(g)})}}catch(g){o.e(g)}finally{o.f()}var d=$(a),c;try{var h=function(){var v=c.value;if(s.has(v))return 1;n.forEachEdge(v,function(b,m,f,x){var y=f===v?x:f;a.has(y)&&i.add(b)})};for(d.s();!(c=d.n()).done;)h()}catch(g){d.e(g)}finally{d.f()}return Array.from(i)}var Mt=150,Wt=50,Bh={both:0,node:1,label:2},Oh={over:0,above:1,below:2,auto:3},Ai=12,Uh=3,jh=(function(){function r(n){me(this,r),I(this,"labelGrid",new Nn),I(this,"edgeAnchorGrid",new Nn),I(this,"displayedNodeLabels",new Set),I(this,"displayedEdgeLabels",new Set),I(this,"edgeLabelCandidates",[]),I(this,"renderedNodeLabels",new Set),I(this,"labelSizeCache",new Map),I(this,"framePassPoints",new Float32Array(0)),I(this,"labelsDirty",!0),this.internals=n}return be(r,[{key:"resetFrame",value:function(){this.displayedNodeLabels=new Set,this.renderedNodeLabels=new Set,this.labelSizeCache.clear()}},{key:"clearEdgeLabels",value:function(){this.displayedEdgeLabels=new Set}},{key:"resetLabelGrid",value:function(){this.labelGrid=new Nn,this.edgeAnchorGrid=new Nn}},{key:"processWebGLLabels",value:function(t){for(var e,a=this.internals,i=a.labelProgram,s=a.primitives,o=a.nodeDataCache,l=(s==null||(e=s.nodes)===null||e===void 0||(e=e.label)===null||e===void 0||(e=e.font)===null||e===void 0?void 0:e.family)||"sans-serif",u=new Map,d=0,c=t.length;d<c;d++){var h=t[d],g=o[h];if(!(g.visibility==="hidden"||!g.label)){var v=g.labelFont||l,b=u.get(v);b?b.push(g.label):u.set(v,[g.label])}}var m=$(u),f;try{for(m.s();!(f=m.n()).done;){var x=Ee(f.value,2),y=x[0],p=x[1],_=mr(y),T=_.family,w=_.weight,E=_.style,D=i.registerFont(T,w,E);i.ensureGlyphsReady(p,D)}}catch(R){m.e(R)}finally{m.f()}}},{key:"measureNodeLabel",value:function(t){var e,a;if(!t.label)return{width:0,height:0,textHeight:0};var i=this.internals,s=i.labelProgram,o=i.primitives,l=(e=t.labelSize)!==null&&e!==void 0?e:14,u=t.labelFont||(o==null||(a=o.nodes)===null||a===void 0||(a=a.label)===null||a===void 0||(a=a.font)===null||a===void 0?void 0:a.family)||"sans-serif",d="".concat(t.label,"|").concat(l,"|").concat(u);if(this.labelSizeCache.has(d))return this.labelSizeCache.get(d);var c=mr(u),h=c.family,g=c.weight,v=c.style,b=s.registerFont(h,g,v),m=s.measureLabel(t.label,l,b);return this.labelSizeCache.set(d,m),m}},{key:"nodeLabelBox",value:function(t,e){var a,i,s,o,l;if(t.visibility==="hidden"||t.labelVisibility==="hidden")return null;var u=this.measureNodeLabel(t),d=u.width,c=u.height,h=u.textHeight;if(!d)return null;var g=(a=(i=this.internals.primitives)===null||i===void 0||(i=i.nodes)===null||i===void 0||(i=i.label)===null||i===void 0?void 0:i.margin)!==null&&a!==void 0?a:xn,v=e+g,b=t.labelBackgroundColor?(s=t.labelBackgroundPadding)!==null&&s!==void 0?s:ei:0,m=d/2,f=c/2,x=m+b,y=f+b,p=h/2,_=0,T=0;switch((o=t.labelPosition)!==null&&o!==void 0?o:"right"){case"left":_=-(v+m);break;case"above":T=-(v+p);break;case"below":T=v+p;break;case"over":break;default:_=v+m}var w=(l=t.labelAngle)!==null&&l!==void 0?l:0,E=_o({x:_,y:T},w),D=E.x,R=E.y,G=Math.abs(Math.cos(w)),C=Math.abs(Math.sin(w)),S=G*x+C*y,F=C*x+G*y;return{minX:D-S,maxX:D+S,minY:R-F,maxY:R+F}}},{key:"computeDisplayedNodeLabels",value:function(){var t=this.internals.getCameraState(),e=this.internals.getDimensions(),a=e.width,i=e.height,s=this.internals.viewportToFramedGraph({x:-Mt,y:-Wt}),o=this.internals.viewportToFramedGraph({x:a+Mt,y:-Wt}),l=this.internals.viewportToFramedGraph({x:-Mt,y:i+Wt}),u=this.internals.viewportToFramedGraph({x:a+Mt,y:i+Wt}),d=Math.min(s.x,o.x,l.x,u.x),c=Math.max(s.x,o.x,l.x,u.x),h=Math.min(s.y,o.y,l.y,u.y),g=Math.max(s.y,o.y,l.y,u.y),v=At({x:.5,y:.5,ratio:1,angle:0},{width:a,height:i},this.internals.getGraphDimensions(),this.internals.getStagePadding()),b=function(N){var M=bn(v,N);return{x:(1+M.x)*a/2,y:(1-M.y)*i/2}},m=b({x:d,y:h}),f=b({x:c,y:h}),x=b({x:d,y:g}),y=b({x:c,y:g}),p={x1:Math.min(m.x,f.x,x.x,y.x),y1:Math.min(m.y,f.y,x.y,y.y),x2:Math.max(m.x,f.x,x.x,y.x),y2:Math.max(m.y,f.y,x.y,y.y)},_=this.internals,T=_.settings,w=_.nodeDataCache,E=_.nodesWithForcedLabels,D=this.labelGrid.getLabelsToDisplay(t.ratio,T.labelDensity,p);Xa(D,E);for(var R=0,G=D.length;R<G;R++){var C=D[R],S=w[C];if(!this.displayedNodeLabels.has(C)&&!(S.visibility==="hidden"||S.labelVisibility==="hidden")&&S.label&&!(S.x<d||S.x>c||S.y<h||S.y>g)){var F=this.internals.framedGraphToViewport(S),z=F.x,P=F.y,A=this.internals.scaleSize(S.size);!Rt(S)&&A<T.labelRenderedSizeThreshold||z<-Mt-A||z>a+Mt+A||P<-Wt-A||P>i+Wt+A||this.displayedNodeLabels.add(C)}}}},{key:"buildFramePassPoints",value:function(){var t=this.internals,e=t.nodeDataCache,a=t.nodeDataTexture;if(!a)return{data:this.framePassPoints,count:0};var i=this.displayedNodeLabels.size*3;this.framePassPoints.length<i&&(this.framePassPoints=new Float32Array(i));var s=this.framePassPoints,o=0,l=$(this.displayedNodeLabels),u;try{for(l.s();!(u=l.n()).done;){var d,c,h=u.value,g=e[h];if(g){var v=a.getIndex(h);v<0||(s[o*3]=v,s[o*3+1]=(d=fn[g.labelPosition||ft.labelPosition])!==null&&d!==void 0?d:0,s[o*3+2]=(c=g.labelAngle)!==null&&c!==void 0?c:0,o++)}}}catch(b){l.e(b)}finally{l.f()}return{data:s,count:o}}},{key:"renderWebGLLabels",value:function(t,e){var a=this.internals,i=a.nodeDataCache,s=a.labelProgram,o=a.primitives,l=a.nodeDataTexture,u=[],d=$(this.displayedNodeLabels),c;try{for(d.s();!(c=d.n()).done;){var h=c.value;if(!this.renderedNodeLabels.has(h)){var g=i[h];e&&g.labelDepth!==e||(this.renderedNodeLabels.add(h),u.push(h))}}}catch(ae){d.e(ae)}finally{d.f()}if(u.length!==0){if(this.labelsDirty){for(var v,b,m,f=0,x=0,y=u.length;x<y;x++){var p=i[u[x]];f+=p.label.length}s.reallocate(f);for(var _=14,T=(v=o==null||(b=o.nodes)===null||b===void 0||(b=b.label)===null||b===void 0?void 0:b.margin)!==null&&v!==void 0?v:xn,w=ft.labelPosition,E=(o==null||(m=o.nodes)===null||m===void 0||(m=m.label)===null||m===void 0||(m=m.font)===null||m===void 0?void 0:m.family)||"sans-serif",D=new Map,R=0,G=0,C=u.length;G<C;G++){var S,F,z,P,A=u[G],k=i[A],N=k.labelFont||E,M=D.get(N);if(M===void 0){var V=mr(N),j=V.family,U=V.weight,X=V.style;M=s.registerFont(j,U,X),D.set(N,M)}var O={text:k.label,x:k.x,y:k.y,size:(S=k.labelSize)!==null&&S!==void 0?S:_,color:k.labelColor,nodeSize:k.size,margin:T,position:(F=k.labelPosition)!==null&&F!==void 0?F:w,hidden:!1,forceLabel:Rt(k),type:"default",zIndex:(z=k.zIndex)!==null&&z!==void 0?z:0,parentType:"node",parentKey:A,fontKey:M,labelAngle:(P=k.labelAngle)!==null&&P!==void 0?P:0,nodeIndex:l.getIndex(A)},J=s.processLabel(A,R,O);R+=J}s.invalidateBuffers()}s.render(t)}}},{key:"renderBackdrops",value:function(t,e){var a=this.internals,i=a.backdropProgram,s=a.nodeDataCache,o=a.nodesWithBackdrop,l=a.attachmentManager,u=a.pixelRatio,d=a.nodeDataTexture,c=[],h=$(o),g;try{for(h.s();!(g=h.n()).done;){var v,b=g.value,m=s[b];if(!(!m||m.visibility==="hidden")&&!(e&&m.depth!==e)){var f=(v=d?.getIndex(b))!==null&&v!==void 0?v:-1;f<0||c.push({key:b,nodeIndex:f})}}}catch(se){h.e(se)}finally{h.f()}if(c.length!==0){i.reallocate(c.length);for(var x=0;x<c.length;x++){var y,p,_,T,w,E,D,R,G=c[x],C=G.key,S=G.nodeIndex,F=s[C],z=this.displayedNodeLabels.has(C),P=z?this.measureNodeLabel(F):{width:0,height:0,textHeight:0},A=P.textHeight,k=P.width,N=P.height,M=0,V=0;if(z&&F.labelAttachment&&l){var j=l.getEntry(C,F.labelAttachment);if(j){var U=F.labelAttachmentPlacement||"below";if(U==="below"||U==="above"){var X=j.height/u;N+=X+wt,k=Math.max(k,j.width/u),V=U==="below"?(X+wt)/2:-(X+wt)/2}else{var O=j.width/u;k+=O+wt,N=Math.max(N,j.height/u),M=U==="right"?(O+wt)/2:-(O+wt)/2}}}var J=F.backdropColor?Ct(F.backdropColor):[255,255,255,255],ae=F.backdropShadowColor?Ct(F.backdropShadowColor):[0,0,0,128],le=J.map(function(se){return se/255}),fe=ae.map(function(se){return se/255}),oe=(y=F.backdropShadowBlur)!==null&&y!==void 0?y:12,te=(p=F.backdropPadding)!==null&&p!==void 0?p:6,ie=F.backdropBorderColor?Ct(F.backdropBorderColor):[0,0,0,0],ye=ie.map(function(se){return se/255}),Z=(_=F.backdropBorderWidth)!==null&&_!==void 0?_:0,q=(T=F.backdropCornerRadius)!==null&&T!==void 0?T:0,B=(w=F.backdropLabelPadding)!==null&&w!==void 0?w:-1,ve=B<0?te:B,ge=(E=Bh[(D=F.backdropArea)!==null&&D!==void 0?D:"both"])!==null&&E!==void 0?E:0,H={key:C,nodeIndex:S,label:F.label,labelWidth:k,labelHeight:N,textHeight:A,type:"default",position:F.labelPosition||ft.labelPosition,labelAngle:(R=F.labelAngle)!==null&&R!==void 0?R:0,backdropColor:le,backdropShadowColor:fe,backdropShadowBlur:oe,backdropPadding:te,backdropBorderColor:ye,backdropBorderWidth:Z,backdropCornerRadius:q,backdropLabelPadding:ve,backdropArea:ge,labelBoxOffset:[M,V]};i.processBackdrop(x,H)}i.invalidateBuffers(),i.render(t)}}},{key:"renderLabelBackgrounds",value:function(t,e){var a=this.internals,i=a.labelBackgroundProgram,s=a.nodeDataCache,o=a.nodeDataTexture,l=Me.nodeLabel.writesPickingThisFrame(this.internals),u=[],d=$(this.displayedNodeLabels),c;try{for(d.s();!(c=d.n()).done;){var h=c.value,g=s[h];!g||g.visibility==="hidden"||e&&g.labelDepth!==e||!l&&!g.labelBackgroundColor||u.push(h)}}catch(S){d.e(S)}finally{d.f()}if(u.length!==0){i.reallocate(u.length);for(var v=0;v<u.length;v++){var b,m,f,x,y=u[v],p=s[y],_=(b=o?.getIndex(y))!==null&&b!==void 0?b:-1;if(!(_<0)){var T=this.measureNodeLabel(p),w=T.width,E=T.height,D=T.textHeight,R=Dt(this.internals.pickingState,"nodeLabel",y)||Dt(this.internals.pickingState,"node",y),G=p.labelBackgroundColor?it(p.labelBackgroundColor):it("transparent"),C={nodeIndex:_,id:Vn(R),color:G,labelWidth:w,labelHeight:E,textHeight:D,positionMode:(m=fn[p.labelPosition||ft.labelPosition])!==null&&m!==void 0?m:0,labelAngle:(f=p.labelAngle)!==null&&f!==void 0?f:0,padding:(x=p.labelBackgroundPadding)!==null&&x!==void 0?x:ei};i.processLabelBackground(v,C)}}i.invalidateBuffers(),i.render(t)}}},{key:"cacheAttachments",value:function(t){var e=this.internals,a=e.attachmentManager,i=e.pixelRatio,s=e.nodeDataCache,o=e.nodesWithBackdrop,l=e.graph;if(a){var u=$(o),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;if(this.displayedNodeLabels.has(c)){var h=s[c];if(!(!h||h.visibility==="hidden")&&!(t&&h.depth!==t)&&h.labelAttachment){var g=l.getNodeAttributes(c),v=this.measureNodeLabel(h),b=v.width,m=v.height,f={node:c,attributes:g,pixelRatio:i,labelWidth:b,labelHeight:m};a.renderAttachment(c,h.labelAttachment,f)}}}}catch(x){u.e(x)}finally{u.f()}a.regenerateAtlas()}}},{key:"renderAttachments",value:function(t,e){var a=this.internals,i=a.attachmentManager,s=a.attachmentProgram,o=a.nodeDataCache,l=a.nodesWithBackdrop,u=a.pixelRatio,d=a.nodeDataTexture;if(!(!i||!s)){var c=0;s.reallocateAttachments(l.size);var h=$(l),g;try{for(h.s();!(g=h.n()).done;){var v,b,m,f,x=g.value;if(this.displayedNodeLabels.has(x)){var y=o[x];if(!(!y||y.visibility==="hidden")&&!(e&&y.labelDepth!==e)&&y.labelAttachment){var p=i.getEntry(x,y.labelAttachment);if(p){var _=(v=d?.getIndex(x))!==null&&v!==void 0?v:-1;if(!(_<0)){var T=this.measureNodeLabel(y),w=T.width,E=T.height,D=T.textHeight,R=(b=bd[y.labelAttachmentPlacement||"below"])!==null&&b!==void 0?b:0;s.processAttachment(c,{nodeIndex:_,atlasX:p.x,atlasY:p.y,atlasW:p.width,atlasH:p.height,attachWidth:p.width/u,attachHeight:p.height/u,positionMode:(m=fn[y.labelPosition||ft.labelPosition])!==null&&m!==void 0?m:0,attachmentPlacement:R,labelWidth:w,labelHeight:E,textHeight:D,labelAngle:(f=y.labelAngle)!==null&&f!==void 0?f:0}),c++}}}}}}catch(G){h.e(G)}finally{h.f()}c!==0&&(s.reallocateAttachments(c),i.bindTexture(ma),s.invalidateBuffers(),s.render(t))}}},{key:"computeDisplayedEdgeLabels",value:function(){var t=this.internals,e=t.graph,a=t.stateManager,i=t.settings,s=t.edgesWithForcedLabels,o=a.getHighlightedNodes(),l=i.edgeLabelAnchors==="allNodes"?new Set(this.edgeAnchorGrid.getLabelsToDisplay(this.internals.getCameraState().ratio,i.labelDensity)):this.displayedNodeLabels,u=a.hovered,d=Wh({graph:e,hoveredNode:u?.kind==="node"?u.key:null,displayedNodeLabels:l,highlightedNodes:o});Xa(d,s),this.edgeLabelCandidates=d,this.displayedEdgeLabels=new Set}},{key:"filterEdgeLabelsForDepth",value:function(t){for(var e=this.internals,a=e.graph,i=e.nodeDataCache,s=e.edgeDataCache,o=[],l=new Set,u=0,d=this.edgeLabelCandidates.length;u<d;u++){var c=this.edgeLabelCandidates[u];if(!l.has(c)){l.add(c);var h=a.extremities(c),g=i[h[0]],v=i[h[1]],b=s[c];!b||!g||!v||b.visibility==="hidden"||b.labelVisibility==="hidden"||g.visibility==="hidden"||v.visibility==="hidden"||t&&b.labelDepth!==t||b.label&&o.push(c)}}return o}},{key:"renderEdgeLabels",value:function(t,e){var a=this.internals,i=a.graph,s=a.nodeDataCache,o=a.edgeDataCache,l=a.primitives,u=a.edgeLabelProgram,d=a.nodeDataTexture,c=a.edgeDataTexture;if(u){var h=this.filterEdgeLabelsForDepth(e),g=$(h),v;try{for(g.s();!(v=g.n()).done;){var b=v.value;this.displayedEdgeLabels.add(b)}}catch(O){g.e(O)}finally{g.f()}if(h.length!==0){if(this.labelsDirty){var m,f,x=0,y=$(h),p;try{for(y.s();!(p=y.n()).done;){var _=p.value;x+=o[_].label.length}}catch(O){y.e(O)}finally{y.f()}u.reallocate(x);var T=(m=l==null||(f=l.edges)===null||f===void 0||(f=f.label)===null||f===void 0?void 0:f.margin)!==null&&m!==void 0?m:5,w="over",E=0,D=$(h),R;try{for(D.s();!(R=D.n()).done;){var G,C,S=R.value,F=i.extremities(S),z=F[0],P=F[1],A=s[z],k=s[P],N=o[S],M=d.getIndex(z),V=d.getIndex(P),j=c.getIndex(S),U={text:N.label,x:(A.x+k.x)/2,y:(A.y+k.y)/2,size:Ai,color:N.labelColor,nodeSize:0,nodeIndex:-1,margin:T,position:(G=N.labelPosition)!==null&&G!==void 0?G:w,hidden:!1,forceLabel:Rt(N),type:"default",zIndex:(C=N.zIndex)!==null&&C!==void 0?C:0,parentType:"edge",parentKey:S,fontKey:"",labelAngle:0,sourceX:A.x,sourceY:A.y,targetX:k.x,targetY:k.y,sourceSize:A.size,targetSize:k.size,sourceShape:A.shape||"circle",targetShape:k.shape||"circle",edgeSize:N.size,offset:0,edgeAttributes:N,sourceNodeIndex:M,targetNodeIndex:V,edgeIndex:j},X=u.processEdgeLabel(S,E,U);E+=X}}catch(O){D.e(O)}finally{D.f()}u.invalidateBuffers()}u.render(t)}}}},{key:"renderEdgeLabelBackgrounds",value:function(t,e){var a,i,s=this.internals,o=s.edgeLabelBackgroundProgram,l=s.edgeLabelProgram,u=s.edgeDataCache,d=s.primitives,c=s.edgeDataTexture;if(!(!c||!l||!o)){var h=Me.edgeLabel.writesPickingThisFrame(this.internals),g=(a=d==null||(i=d.edges)===null||i===void 0||(i=i.label)===null||i===void 0?void 0:i.margin)!==null&&a!==void 0?a:5,v="over",b=this.filterEdgeLabelsForDepth(e),m=[],f=$(b),x;try{for(f.s();!(x=f.n()).done;){var y=x.value;!h&&!u[y].labelBackgroundColor||m.push(y)}}catch(A){f.e(A)}finally{f.f()}if(m.length!==0){o.reallocate(m.length);for(var p=0;p<m.length;p++){var _,T,w,E=m[p],D=u[E],R=D.label,G=l.measureLabelAtlasWidth(R),C=(_=D.labelPosition)!==null&&_!==void 0?_:v,S=typeof C=="string"&&(T=Oh[C])!==null&&T!==void 0?T:0,F=Dt(this.internals.pickingState,"edgeLabel",E)||Dt(this.internals.pickingState,"edge",E),z=D.labelBackgroundColor?it(D.labelBackgroundColor):it("transparent"),P={edgeIndex:c.getIndex(E),baseFontSize:Ai,totalTextWidth:G,positionMode:S,margin:g,padding:(w=D.labelBackgroundPadding)!==null&&w!==void 0?w:Uh,color:z,id:Vn(F),edgeAttributes:D};o.processEdgeLabelBackground(p,E,P)}o.invalidateBuffers(),o.render(t)}}}}])})(),Hh=(function(){function r(n,t,e,a){me(this,r),I(this,"nodeStates",new Map),I(this,"edgeStates",new Map),I(this,"hovered",null),I(this,"dirtyNodes",new Set),I(this,"dirtyEdges",new Set),I(this,"graphStateChanged",!1),I(this,"graphStateFlagsDirty",!1),this.scheduleRefresh=n,this.customNodeStateDefaults=t,this.customEdgeStateDefaults=e,this.customGraphStateDefaults=a,this.graphState=Ba(a)}return be(r,[{key:"getNodeState",value:function(t){t=""+t;var e=this.nodeStates.get(t);return e||(e=Fu(this.customNodeStateDefaults),this.nodeStates.set(t,e)),e}},{key:"getEdgeState",value:function(t){t=""+t;var e=this.edgeStates.get(t);return e||(e=Nu(this.customEdgeStateDefaults),this.edgeStates.set(t,e)),e}},{key:"getGraphState",value:function(){return this.flushGraphStateFlags(),this.graphState}},{key:"getHighlightedNodes",value:function(){var t=new Set,e=$(this.nodeStates),a;try{for(e.s();!(a=e.n()).done;){var i=Ee(a.value,2),s=i[0],o=i[1];o.isHighlighted&&t.add(s)}}catch(l){e.e(l)}finally{e.f()}return t}},{key:"setNodeState",value:function(t,e){t=""+t;var a=this.getNodeState(t);if(on(a,e)){var i=K(K({},a),e);this.nodeStates.set(t,i),this.dirtyNodes.add(t),this.updateHoveredNodeTracking(t,a,i),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}}},{key:"setEdgeState",value:function(t,e){t=""+t;var a=this.getEdgeState(t);if(on(a,e)){var i=K(K({},a),e);this.edgeStates.set(t,i),this.dirtyEdges.add(t),this.updateHoveredEdgeTracking(t,a,i),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}}},{key:"setGraphState",value:function(t){if(on(this.graphState,t)){var e=K(K({},this.graphState),t);e.isIdle=!e.isPanning&&!e.isZooming&&!e.isDragging,this.graphState=e,this.graphStateChanged=!0,this.scheduleRefresh()}}},{key:"setNodesState",value:function(t,e){var a=!1,i=$(t),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;o=""+o;var l=this.getNodeState(o);if(on(l,e)){var u=K(K({},l),e);this.nodeStates.set(o,u),this.dirtyNodes.add(o),this.updateHoveredNodeTracking(o,l,u),a=!0}}}catch(d){i.e(d)}finally{i.f()}a&&(this.graphStateFlagsDirty=!0,this.scheduleRefresh())}},{key:"setEdgesState",value:function(t,e){var a=!1,i=$(t),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;o=""+o;var l=this.getEdgeState(o);if(on(l,e)){var u=K(K({},l),e);this.edgeStates.set(o,u),this.dirtyEdges.add(o),this.updateHoveredEdgeTracking(o,l,u),a=!0}}}catch(d){i.e(d)}finally{i.f()}a&&(this.graphStateFlagsDirty=!0,this.scheduleRefresh())}},{key:"markNodesDirty",value:function(t){var e=$(t),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;this.dirtyNodes.add(i)}}catch(s){e.e(s)}finally{e.f()}this.scheduleRefresh()}},{key:"removeNode",value:function(t){this.nodeStates.delete(t),this.dirtyNodes.delete(t),this.clearHoveredFor("node",t),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"removeEdge",value:function(t){this.edgeStates.delete(t),this.dirtyEdges.delete(t),this.clearHoveredFor("edge",t),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"pruneNodes",value:function(t){var e=$(this.nodeStates.keys()),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;t(i)||this.removeNode(i)}}catch(s){e.e(s)}finally{e.f()}}},{key:"pruneEdges",value:function(t){var e=$(this.edgeStates.keys()),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;t(i)||this.removeEdge(i)}}catch(s){e.e(s)}finally{e.f()}}},{key:"clearNodes",value:function(){this.nodeStates.clear(),this.dirtyNodes.clear(),this.clearHoveredForKinds(jn("node")),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"clearEdges",value:function(){this.edgeStates.clear(),this.dirtyEdges.clear(),this.clearHoveredForKinds(jn("edge")),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"resetGraphState",value:function(){this.graphState=Ba(this.customGraphStateDefaults),this.graphStateChanged=!1,this.graphStateFlagsDirty=!1}},{key:"clearDirtyTracking",value:function(){this.dirtyNodes.clear(),this.dirtyEdges.clear(),this.graphStateChanged=!1}},{key:"setHovered",value:function(t){this.hovered=t}},{key:"clearHoveredFor",value:function(t,e){this.hovered&&this.hovered.key===e&&jn(t).includes(this.hovered.kind)&&(this.hovered=null)}},{key:"clearHoveredForKinds",value:function(t){this.hovered&&t.includes(this.hovered.kind)&&(this.hovered=null)}},{key:"updateGraphStateFromNodes",value:function(){var t,e=!1,a=!1,i=!1,s=$(this.nodeStates),o;try{for(s.s();!(o=s.n()).done;){var l=Ee(o.value,2),u=l[1];if(u.isHovered&&(e=!0),u.isHighlighted&&(a=!0),u.isDragged&&(i=!0),e&&a&&i)break}}catch(c){s.e(c)}finally{s.f()}!e&&((t=this.hovered)===null||t===void 0?void 0:t.kind)==="edge"&&(e=!0);var d=!this.graphState.isPanning&&!this.graphState.isZooming&&!i;(this.graphState.hasHovered!==e||this.graphState.hasHighlighted!==a||this.graphState.isDragging!==i||this.graphState.isIdle!==d)&&(this.graphStateChanged=!0),this.graphState=K(K({},this.graphState),{},{hasHovered:e,hasHighlighted:a,isDragging:i,isIdle:d})}},{key:"updateGraphStateFromEdges",value:function(){var t,e=((t=this.hovered)===null||t===void 0?void 0:t.kind)==="node";if(!e){var a=$(this.edgeStates),i;try{for(a.s();!(i=a.n()).done;){var s=Ee(i.value,2),o=s[1];if(o.isHovered){e=!0;break}}}catch(l){a.e(l)}finally{a.f()}}this.graphState.hasHovered!==e&&(this.graphStateChanged=!0),this.graphState=K(K({},this.graphState),{},{hasHovered:e})}},{key:"flushGraphStateFlags",value:function(){this.graphStateFlagsDirty&&(this.updateGraphStateFromNodes(),this.updateGraphStateFromEdges(),this.graphStateFlagsDirty=!1)}},{key:"updateHoveredNodeTracking",value:function(t,e,a){var i;if(e.isHovered!==a.isHovered)if(a.isHovered){var s;if(((s=this.hovered)===null||s===void 0?void 0:s.kind)==="node"&&this.hovered.key!==t){var o=this.hovered.key,l=this.getNodeState(o);this.nodeStates.set(o,K(K({},l),{},{isHovered:!1})),this.dirtyNodes.add(o)}this.hovered={kind:"node",key:t}}else((i=this.hovered)===null||i===void 0?void 0:i.kind)==="node"&&this.hovered.key===t&&(this.hovered=null)}},{key:"updateHoveredEdgeTracking",value:function(t,e,a){var i;if(e.isHovered!==a.isHovered)if(a.isHovered){var s;if(((s=this.hovered)===null||s===void 0?void 0:s.kind)==="edge"&&this.hovered.key!==t){var o=this.hovered.key,l=this.getEdgeState(o);this.edgeStates.set(o,K(K({},l),{},{isHovered:!1})),this.dirtyEdges.add(o)}this.hovered={kind:"edge",key:t}}else((i=this.hovered)===null||i===void 0?void 0:i.kind)==="edge"&&this.hovered.key===t&&(this.hovered=null)}}])})(),Ri=1,Di=2,Ci=3,ki=4,$h=(function(r){function n(t,e){var a,i,s,o,l,u=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};me(this,n),l=Ie(this,n),I(l,"nodeReducer",null),I(l,"edgeReducer",null),I(l,"stageCanvas",null),I(l,"mouseLayer",null),I(l,"gestureHint",null),I(l,"extraElements",{}),I(l,"webGLContext",null),I(l,"pickingFrameBuffer",null),I(l,"pickingTexture",null),I(l,"pickingDepthBuffer",null),I(l,"activeListeners",{}),I(l,"nodeVariableEntries",[]),I(l,"edgeVariableEntries",[]),I(l,"edgePathsByName",new Map),I(l,"nodeProgramIndex",{}),I(l,"edgeProgramIndex",{}),I(l,"edgeTextureIndexCache",{}),I(l,"nodeGraphCoords",{}),I(l,"nodeExtent",{x:[0,1],y:[0,1]}),I(l,"matrix",et()),I(l,"invMatrix",et()),I(l,"correctionRatio",1),I(l,"frameId",0),I(l,"customBBox",null),I(l,"gpuTimerExt",void 0),I(l,"activeGpuTimerQuery",null),I(l,"pendingGpuTimerQueries",[]),I(l,"normalizationFunction",Br({x:[0,1],y:[0,1]})),I(l,"graphToViewportRatio",1),I(l,"pickingState",yh()),I(l,"prevNodeVisibilities",{}),I(l,"width",0),I(l,"height",0),I(l,"autoRescaleFrozen",!1),I(l,"stylesDeclaration",null),I(l,"resolvedStageStyle",{}),I(l,"renderFrame",null),I(l,"contextLost",!1),I(l,"pendingProcess","full"),I(l,"needToRefreshState",!1),I(l,"checkEdgesEventsFrame",null),I(l,"edgeStyleAnalysis",{dependency:"static",xAttribute:null,yAttribute:null}),I(l,"depthLayers",ce(Wr)),I(l,"customLayerPrograms",new Map),I(l,"nodeShapeSlug",null),I(l,"sdfAtlas",null),I(l,"depthRanges",{nodes:{},edges:{}}),I(l,"nodeBaseDepth",{}),I(l,"edgeBaseDepth",{});var d=u.primitives,c=u.styles,h=u.settings,g=h===void 0?{}:h,v=u.nodeReducer,b=u.edgeReducer,m=u.customNodeState,f=u.customEdgeState,x=u.customGraphState;l.stateManager=new Hh(function(){return l.scheduleStateRefresh()},m,f,x);var y=d??$u;l.stylesDeclaration=c?{nodes:(a=c.nodes)!==null&&a!==void 0?a:hr.nodes,edges:(i=c.edges)!==null&&i!==void 0?i:hr.edges,stage:c.stage}:hr,l.nodeReducer=v??null,l.edgeReducer=b??null;var p=Ua(l.stylesDeclaration.nodes);l.nodeReducer&&(p.dependency="graph-state"),l.edgeStyleAnalysis=Ua(l.stylesDeclaration.edges),l.edgeReducer&&(l.edgeStyleAnalysis.dependency="graph-state"),l.stylesDeclaration.stage&&(l.resolvedStageStyle=qa(l.stylesDeclaration.stage,l.stateManager.graphState));var _=Qu(g);if(pr(_),_.enableNodeDrag){var T=p.xAttribute,w=p.yAttribute;if((!T||!w)&&!_.dragPositionToAttributes)throw new Error('Sigma: `enableNodeDrag` is true but position attribute names could not be inferred from styles. Either use attribute bindings for x/y in your node styles (e.g. `x: { attribute: "x" }`), or provide a `dragPositionToAttributes` setting.')}if(Zu(t),!(e instanceof HTMLElement))throw new Error("Sigma: container should be an html element.");l.container=e,l.edgeGroups=new bh(t,function(k,N){for(var M=0;M<k.length;M++){var V=l.stateManager.getEdgeState(k[M]);V.parallelIndex=M,V.parallelCount=N}});var E=new mh(t,l.viewportToGraph.bind(l),l.setNodesState.bind(l),function(k,N){return l.emit(k,N)});if(l.depthLayers=(s=y.depthLayers)!==null&&s!==void 0?s:ce(Wr),!(c!=null&&c.nodes)&&!zr.every(function(k){return l.depthLayers.includes(k)}))throw new Error("Sigma: depthLayers must include ".concat(zr.join(", ")," for the built-in node styles."));if(!(c!=null&&c.edges)&&!Mr.every(function(k){return l.depthLayers.includes(k)}))throw new Error("Sigma: depthLayers must include ".concat(Mr.join(", ")," for the built-in edge styles."));l.itemBuckets={nodes:new ci(l.depthLayers),edges:new ci(l.depthLayers)},l.initWebGLContext(),l.mouseLayer=yn("div",{position:"absolute",touchAction:"none",userSelect:"none"},{class:"sigma-mouse"}),l.container.appendChild(l.mouseLayer),l.resolvedStageStyle.background&&(l.container.style.backgroundColor=l.resolvedStageStyle.background),l.resolvedStageStyle.cursor&&(l.container.style.cursor=l.resolvedStageStyle.cursor);var D=new nh(l.webGLContext),R=new hi(l.webGLContext,{channels:1}),G=new ih(l.webGLContext),C=new hi(l.webGLContext,{channels:4}),S=l.webGLContext,F=new Mh({gl:S,getFrameBuffer:function(){return l.pickingFrameBuffer},getPixelRatio:function(){return l.internals.pixelRatio},getDownSizingRatio:function(){return l.internals.settings.pickingDownSizingRatio},isRenderPending:function(){return l.renderFrame!==null},onIndex:function(N,M){var V;return cs(l.internals,(V=l.pickingState.lookup[N])!==null&&V!==void 0?V:null,M)}}),z=l.initPrograms(y,_),P=y==null||(o=y.nodes)===null||o===void 0?void 0:o.labelAttachments,A=null;return P&&Object.keys(P).length>0&&(A=new th(S,P,function(){return l.scheduleRender()})),l.internals=K(K({nodeDataCache:{},edgeDataCache:{},nodesWithForcedLabels:new Set,nodesWithBackdrop:new Set,edgesWithForcedLabels:new Set,settings:_,primitives:y,pixelRatio:Or(),graph:t,stateManager:l.stateManager,dragManager:E,hoverResolver:F,nodeStyleAnalysis:p,pickingState:l.pickingState},z),{},{attachmentManager:A,nodeDataTexture:D,nodeFrameTexture:R,edgeDataTexture:G,edgeFrameTexture:C,getDimensions:function(){return l.getDimensions()},getGraphDimensions:function(){return l.getGraphDimensions()},getStagePadding:function(){return l.getStagePadding()},getCameraState:function(){return l.camera.getState()},getHitAtPosition:function(N){return l.getHitAtPosition(N)},setNodeState:function(N,M){return l.setNodeState(N,M)},setEdgeState:function(N,M){return l.setEdgeState(N,M)},updateContainerCursor:function(){return l.updateContainerCursor()},scheduleRefresh:function(){return l.scheduleRefresh()},viewportToFramedGraph:function(N){return l.viewportToFramedGraph(N)},viewportToGraph:function(N){return l.viewportToGraph(N)},framedGraphToViewport:function(N){return l.framedGraphToViewport(N)},scaleSize:function(N){return l.scaleSize(N)},emit:function(N,M){return l.emit(N,M)}}),l.labelRenderer=new jh(l.internals),l.resize(),l.initializeWebGLLabels(),l.camera=new vi,l.bindCameraHandlers(),l.mouseCaptor=new fh(l.mouseLayer,l),l.mouseCaptor.setSettings(l.internals.settings),l.touchCaptor=new ph(l.mouseLayer,l),l.touchCaptor.setSettings(l.internals.settings),l.bindEventHandlers(),l.bindGraphHandlers(),l.handleSettingsUpdate(),l.refresh(),l}return Fe(n,r),be(n,[{key:"initializeWebGLLabels",value:function(){this.sdfAtlas=new $t,this.sdfAtlas.registerFont({family:"sans-serif",weight:"normal",style:"normal"})}},{key:"resetWebGLTexture",value:function(){var e=this.webGLContext;if(!this.pickingFrameBuffer)return this;var a=Math.ceil(this.width*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio),i=Math.ceil(this.height*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio);e.bindFramebuffer(e.FRAMEBUFFER,this.pickingFrameBuffer),this.pickingTexture&&e.deleteTexture(this.pickingTexture);var s=e.createTexture();s&&(e.bindTexture(e.TEXTURE_2D,s),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,a,i,0,e.RGBA,e.UNSIGNED_BYTE,null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,s,0),this.pickingTexture=s),this.pickingDepthBuffer&&e.deleteRenderbuffer(this.pickingDepthBuffer);var o=e.createRenderbuffer();return o&&(e.bindRenderbuffer(e.RENDERBUFFER,o),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,a,i),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,o),this.pickingDepthBuffer=o),e.bindFramebuffer(e.FRAMEBUFFER,null),this}},{key:"bindCameraHandlers",value:function(){var e=this;return this.activeListeners.camera=function(){e.refreshMatrices(),e.labelRenderer.labelsDirty=!0,e.scheduleRender()},this.activeListeners.cameraAnimationStart=function(a){var i=a.from,s=a.to;i.ratio!==s.ratio&&e.stateManager.setGraphState({isZooming:!0})},this.activeListeners.cameraAnimationEnd=function(){e.stateManager.setGraphState({isZooming:!1})},this.camera.on("updated",this.activeListeners.camera),this.camera.on("animationStart",this.activeListeners.cameraAnimationStart),this.camera.on("animationEnd",this.activeListeners.cameraAnimationEnd),this}},{key:"unbindCameraHandlers",value:function(){return this.camera.removeListener("updated",this.activeListeners.camera),this.camera.removeListener("animationStart",this.activeListeners.cameraAnimationStart),this.camera.removeListener("animationEnd",this.activeListeners.cameraAnimationEnd),this}},{key:"getHitAtPosition",value:function(e){var a;if(this.contextLost)return null;var i=this.webGLContext;i.bindFramebuffer(i.FRAMEBUFFER,this.pickingFrameBuffer);var s=uu(i,this.pickingFrameBuffer,e.x,e.y,this.internals.pixelRatio,this.internals.settings.pickingDownSizingRatio),o=wo.apply(void 0,ce(s));return(a=this.pickingState.lookup[o])!==null&&a!==void 0?a:null}},{key:"bindEventHandlers",value:function(){return Ah(this.internals,this.mouseCaptor,this.touchCaptor,this.activeListeners),this}},{key:"bindGraphHandlers",value:function(){var e=this;return Rh({graph:this.internals.graph,edgeGroups:this.edgeGroups,updateNode:this.updateNode.bind(this),removeNode:this.removeNode.bind(this),addEdge:this.addEdge.bind(this),updateEdge:this.updateEdge.bind(this),removeEdge:this.removeEdge.bind(this),clearEdgeState:this.clearEdgeState.bind(this),clearNodeState:this.clearNodeState.bind(this),clearEdgeIndices:this.clearEdgeIndices.bind(this),clearNodeIndices:this.clearNodeIndices.bind(this),refresh:this.refresh.bind(this),scheduleProcess:function(){e.pendingProcess="full",e.scheduleRender()},markNodesDirty:function(i){e.internals.nodeStyleAnalysis.dependency==="graph-state"&&e.stateManager.markNodesDirty(i)}},this.activeListeners),this}},{key:"unbindGraphHandlers",value:function(){Dh(this.internals.graph,this.activeListeners)}},{key:"getNodeShapeId",value:function(e){return this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&e.shape&&e.shape in this.internals.nodeShapeMap?this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[e.shape]]:On(e.shape||"circle")}},{key:"processNodes",value:function(){var e=this,a=this.internals.graph,i=this.internals.settings,s=this.getDimensions(),o=i.autoRescale,l=i.autoRescaleContent,u=this.nodeExtent;if(o===!1){var d=s.width,c=s.height;u={x:[-d/2,d/2],y:[-c/2,c/2]}}else(o!=="once"||!this.autoRescaleFrozen)&&(u=this.computeNodeExtent(),l!=="positions"&&!this.customBBox&&(u=Ph({extent:u,coords:this.nodeGraphCoords,nodeData:this.internals.nodeDataCache,dimensions:s,stagePadding:this.getStagePadding(),zoomToSizeRatioFunction:i.zoomToSizeRatioFunction,itemSizesReference:i.itemSizesReference,fitLabels:l==="labels",nodeLabelBox:function(V,j){return e.labelRenderer.nodeLabelBox(V,j)}})),o==="once"&&(this.autoRescaleFrozen=!0));this.nodeExtent=u,this.normalizationFunction=Br(this.customBBox||this.nodeExtent);var h=new vi,g=At(h.getState(),s,this.getGraphDimensions(),this.getStagePadding());this.labelRenderer.labelGrid.resizeAndClear(s,i.labelGridCellSize),this.labelRenderer.edgeAnchorGrid.resizeAndClear(s,i.labelGridCellSize);var v=i.renderEdgeLabels&&i.edgeLabelAnchors==="allNodes",b=!1;Fn(this.pickingState,"node");for(var m=a.nodes(),f=0,x=m.length;f<x;f++){var y=m[f],p=this.internals.nodeDataCache[y],_=this.nodeGraphCoords[y];p.x=_.x,p.y=_.y,this.normalizationFunction.applyTo(p),p.visibility!==this.prevNodeVisibilities[y]&&(b=!0),typeof p.label=="string"&&p.visibility!=="hidden"&&p.labelVisibility!=="hidden"&&this.labelRenderer.labelGrid.add(y,p.size,this.framedGraphToViewport(p,{matrix:g})),v&&p.visibility!=="hidden"&&this.labelRenderer.edgeAnchorGrid.add(y,p.size,this.framedGraphToViewport(p,{matrix:g}))}this.labelRenderer.labelGrid.organize(),this.labelRenderer.edgeAnchorGrid.organize(),this.nodeProgram.reallocate(m.length);var T=0;this.depthRanges.nodes={},this.nodeBaseDepth={};var w=this.internals.nodeDataCache,E=$(this.depthLayers),D;try{for(E.s();!(D=E.n()).done;){var R=D.value,G=this.itemBuckets.nodes.getSorted(R,function(M){return w[M].zIndex});if(G.length!==0){this.depthRanges.nodes[R]=[{offset:T,count:G.length}];var C=$(G),S;try{for(C.s();!(S=C.n()).done;){var F=S.value;this.nodeBaseDepth[F]=R,xi(this.pickingState,"node",F),this.addNodeToProgram(F,T++)}}catch(M){C.e(M)}finally{C.f()}}}}catch(M){E.e(M)}finally{E.f()}this.nodeProgram.invalidateBuffers();for(var z=0,P=m.length;z<P;z++)this.prevNodeVisibilities[m[z]]=this.internals.nodeDataCache[m[z]].visibility;this.labelRenderer.processWebGLLabels(m);var A=$(this.customLayerPrograms.values()),k;try{for(A.s();!(k=A.n()).done;){var N=k.value.program;N.cacheData&&N.cacheData()}}catch(M){A.e(M)}finally{A.f()}return b}},{key:"processEdges",value:function(){var e=this.internals.graph,a=e.edges();this.edgeProgram.reallocate(a.length);var i=0;Fn(this.pickingState,"edge"),this.depthRanges.edges={},this.edgeBaseDepth={};var s=this.internals.edgeDataCache,o=$(this.depthLayers),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=this.itemBuckets.edges.getSorted(u,function(v){return s[v].zIndex});if(d.length!==0){this.depthRanges.edges[u]=[{offset:i,count:d.length}];var c=$(d),h;try{for(c.s();!(h=c.n()).done;){var g=h.value;this.edgeBaseDepth[g]=u,xi(this.pickingState,"edge",g),this.addEdgeToProgram(g,i++)}}catch(v){c.e(v)}finally{c.f()}}}}catch(v){o.e(v)}finally{o.f()}this.edgeProgram.invalidateBuffers()}},{key:"updateNodeDepthRanges",value:function(e,a,i){var s=this.nodeProgramIndex[e];s!==void 0&&(Za(this.depthRanges.nodes,a,s),Qa(this.depthRanges.nodes,i,s))}},{key:"updateEdgeDepthRanges",value:function(e,a,i){var s=this.edgeProgramIndex[e];s!==void 0&&(Za(this.depthRanges.edges,a,s),Qa(this.depthRanges.edges,i,s))}},{key:"handleSettingsUpdate",value:function(){var e=this,a=this.internals.settings;return this.camera.minRatio=a.minCameraRatio,this.camera.maxRatio=a.maxCameraRatio,this.camera.enabledZooming=a.enableCameraZooming,this.camera.enabledPanning=a.enableCameraPanning,this.camera.enabledRotation=a.enableCameraRotation,a.cameraPanBoundaries?this.camera.constrainState=function(i){return e.cleanCameraState(i,a.cameraPanBoundaries&&_e(a.cameraPanBoundaries)==="object"?a.cameraPanBoundaries:{})}:this.camera.constrainState=null,this.camera.setState(this.camera.getState()),this.mouseLayer.style.touchAction=a.gestureTarget==="graph"?"none":a.gestureTarget==="shared"?"pan-x pan-y":"auto",a.gestureTarget!=="shared"&&this.gestureHint&&(this.gestureHint.kill(),this.gestureHint=null),this.mouseCaptor.setSettings(this.internals.settings),this.touchCaptor.setSettings(this.internals.settings),this}},{key:"cleanCameraState",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=a.tolerance,s=i===void 0?0:i,o=a.boundaries,l=K({},e),u=o||this.nodeExtent,d=Ee(u.x,2),c=d[0],h=d[1],g=Ee(u.y,2),v=g[0],b=g[1],m=[this.graphToViewport({x:c,y:v},{cameraState:e}),this.graphToViewport({x:h,y:v},{cameraState:e}),this.graphToViewport({x:c,y:b},{cameraState:e}),this.graphToViewport({x:h,y:b},{cameraState:e})],f=1/0,x=-1/0,y=1/0,p=-1/0;m.forEach(function(F){var z=F.x,P=F.y;f=Math.min(f,z),x=Math.max(x,z),y=Math.min(y,P),p=Math.max(p,P)});var _=x-f,T=p-y,w=this.getDimensions(),E=w.width,D=w.height,R=0,G=0;if(_>=E?x<E-s?R=x-(E-s):f>s&&(R=f-s):x>E+s?R=x-(E+s):f<-s&&(R=f+s),T>=D?p<D-s?G=p-(D-s):y>s&&(G=y-s):p>D+s?G=p-(D+s):y<-s&&(G=y+s),R||G){var C=this.viewportToFramedGraph({x:0,y:0},{cameraState:e}),S=this.viewportToFramedGraph({x:R,y:G},{cameraState:e});R=S.x-C.x,G=S.y-C.y,l.x+=R,l.y+=G}return l}},{key:"refreshMatrices",value:function(){var e=this.camera.getState(),a=this.getDimensions(),i=this.getGraphDimensions(),s=this.getStagePadding();this.matrix=At(e,a,i,s),this.invMatrix=At(e,a,i,s,!0),this.correctionRatio=au(this.matrix,e,a),this.graphToViewportRatio=this.getGraphToViewportRatio()}},{key:"processData",value:function(){var e;this.emit("beforeProcess"),(e=this.internals.attachmentManager)===null||e===void 0||e.clear();var a=K({},this.pickingState.idsByKind),i=this.processNodes();(this.pendingProcess==="full"||i)&&this.processEdges(),xh(this.pickingState,this.internals),_h(a,this.pickingState.idsByKind)||this.internals.hoverResolver.invalidate(),this.pendingProcess="none",this.emit("afterProcess")}},{key:"render",value:function(){var e=this;if(this.contextLost)return this;this.emit("beforeRender");var a=function(){return e.internals.hoverResolver.frameRendered(),e.emit("afterRender"),e};if(this.renderFrame&&(cancelAnimationFrame(this.renderFrame),this.renderFrame=null),this.resize(),(this.pendingProcess!=="none"||this.needToRefreshState)&&(this.labelRenderer.labelsDirty=!0),this.pendingProcess!=="none"&&this.processData(),this.needToRefreshState&&this.refreshState(),this.needToRefreshState=!1,this.stateManager.clearDirtyTracking(),this.pendingProcess!=="none"&&this.processData(),this.clear(),this.resetWebGLTexture(),!this.internals.graph.order)return a();var i=this.mouseCaptor,s=this.camera.isAnimating()||i.isMoving||i.draggedEvents||i.currentWheelDirection;if(this.refreshMatrices(),this.frameId++,this.internals.settings.renderEdgeLabels&&!this.internals.edgeLabelProgram){var o=this.createEdgeLabelPrograms(),l=o.labelProgram,u=o.labelBackgroundProgram;this.internals.edgeLabelProgram=l,this.internals.edgeLabelBackgroundProgram=u}var d=this.internals.settings.DEBUG_logRenderStats?this.getDebugPrograms():null;d&&d.forEach(function(O){return O.resetDebugStats()}),this.internals.settings.DEBUG_gpuTimerQueries&&this.beginGpuTimerQuery(),this.internals.nodeFrameTexture.ensureCapacity(this.internals.nodeDataTexture.getCapacity()),this.internals.edgeFrameTexture.ensureCapacity(this.internals.edgeDataTexture.getCapacity());var c=this.getRenderParams(),h=Me.edge.writesPickingThisFrame(this.internals)?c:K(K({},c),{},{pickingFrameBuffer:null});this.labelRenderer.resetFrame();var g=this.webGLContext,v=Math.ceil(this.width*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio),b=Math.ceil(this.height*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio);if(g.bindFramebuffer(g.FRAMEBUFFER,this.pickingFrameBuffer),g.viewport(0,0,v,b),g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT),g.bindFramebuffer(g.FRAMEBUFFER,null),g.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio),g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT),this.internals.nodeDataTexture.upload(),this.internals.edgeDataTexture.upload(),this.nodeProgram.uploadLayerTexture(),this.edgeProgram.uploadAttributeTexture(),this.emit("afterTexturesUpload"),this.internals.nodeDataTexture.bind(Ci),this.internals.edgeDataTexture.bind(ki),this.edgeFramePass.run(c,this.internals.edgeFrameTexture,this.internals.edgeDataTexture.getHighWaterMark(),this.edgeProgram.getAttributeTexture(),this.nodeProgram.getAttributeTexture()),this.internals.edgeFrameTexture.bind(Ri),this.internals.settings.renderLabels){this.labelRenderer.computeDisplayedNodeLabels();var m=this.labelRenderer.buildFramePassPoints(),f=m.data,x=m.count;this.nodeFramePass.run(f,x,this.internals.nodeFrameTexture,c,this.nodeProgram.getAttributeTexture()),this.internals.nodeFrameTexture.bind(Di)}this.internals.settings.renderEdgeLabels&&this.labelRenderer.computeDisplayedEdgeLabels();var y=$(this.customLayerPrograms.values()),p;try{for(y.s();!(p=y.n()).done;){var _=p.value.program;_.preRender&&_.preRender(c)}}catch(O){y.e(O)}finally{y.f()}g.bindFramebuffer(g.FRAMEBUFFER,null),g.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio),g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);var T=!this.internals.settings.hideLabelsOnMove||!s,w=$(this.depthLayers),E;try{for(w.s();!(E=w.n()).done;){var D=E.value,R=$(this.customLayerPrograms.values()),G;try{for(R.s();!(G=R.n()).done;){var C=G.value;C.depth===D&&C.program.render(c)}}catch(O){R.e(O)}finally{R.f()}var S=this.depthRanges.edges[D];if(S&&(!this.internals.settings.hideEdgesOnMove||!s)){var F=$(S),z;try{for(F.s();!(z=F.n()).done;){var P=z.value,A=P.offset,k=P.count;k>0&&this.edgeProgram.render(h,A,k)}}catch(O){F.e(O)}finally{F.f()}}this.internals.settings.renderEdgeLabels&&T&&(this.labelRenderer.renderEdgeLabelBackgrounds(Me.edgeLabel.writesPickingThisFrame(this.internals)?c:K(K({},c),{},{pickingFrameBuffer:null}),D),this.labelRenderer.renderEdgeLabels(c,D)),this.labelRenderer.cacheAttachments(D),this.labelRenderer.renderBackdrops(K(K({},c),{},{pickingFrameBuffer:null}),D);var N=this.depthRanges.nodes[D];if(N){var M=$(N),V;try{for(M.s();!(V=M.n()).done;){var j=V.value,U=j.offset,X=j.count;X>0&&this.nodeProgram.render(c,U,X)}}catch(O){M.e(O)}finally{M.f()}}T&&(this.labelRenderer.renderAttachments(K(K({},c),{},{pickingFrameBuffer:null}),D),this.labelRenderer.renderLabelBackgrounds(Me.nodeLabel.writesPickingThisFrame(this.internals)?c:K(K({},c),{},{pickingFrameBuffer:null}),D),this.internals.settings.renderLabels&&this.labelRenderer.renderWebGLLabels(c,D))}}catch(O){w.e(O)}finally{w.f()}return this.labelRenderer.labelsDirty=!1,this.internals.settings.DEBUG_displayPickingLayer&&(g.bindFramebuffer(g.READ_FRAMEBUFFER,this.pickingFrameBuffer),g.bindFramebuffer(g.DRAW_FRAMEBUFFER,null),g.blitFramebuffer(0,0,v,b,0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio,g.COLOR_BUFFER_BIT,g.NEAREST)),this.internals.settings.DEBUG_gpuTimerQueries&&this.endGpuTimerQuery(),this.pollGpuTimerQueries(),d&&this.logRenderStats(d),a()}},{key:"getDebugPrograms",value:function(){return[this.nodeProgram,this.edgeProgram,this.internals.labelProgram,this.internals.edgeLabelProgram,this.internals.edgeLabelBackgroundProgram,this.internals.backdropProgram,this.internals.labelBackgroundProgram,this.internals.attachmentProgram].filter(function(e){return e!==null})}},{key:"logRenderStats",value:function(e){var a={},i=$(e),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;a[o.constructor.name]=K({},o.debugStats)}}catch(l){i.e(l)}finally{i.f()}console.log("[sigma] DEBUG_logRenderStats: frame #".concat(this.frameId)),console.table(a)}},{key:"getGpuTimerExtension",value:function(){return this.gpuTimerExt===void 0&&(this.gpuTimerExt=this.webGLContext.getExtension("EXT_disjoint_timer_query_webgl2"),this.gpuTimerExt||console.warn("Sigma: DEBUG_gpuTimerQueries is enabled, but this browser/driver doesn't support EXT_disjoint_timer_query_webgl2.")),this.gpuTimerExt}},{key:"beginGpuTimerQuery",value:function(){var e=this.getGpuTimerExtension();if(e){var a=this.webGLContext,i=a.createQuery();i&&(a.beginQuery(e.TIME_ELAPSED_EXT,i),this.activeGpuTimerQuery=i)}}},{key:"endGpuTimerQuery",value:function(){!this.gpuTimerExt||!this.activeGpuTimerQuery||(this.webGLContext.endQuery(this.gpuTimerExt.TIME_ELAPSED_EXT),this.pendingGpuTimerQueries.push({query:this.activeGpuTimerQuery,frameId:this.frameId}),this.activeGpuTimerQuery=null)}},{key:"pollGpuTimerQueries",value:function(){if(this.pendingGpuTimerQueries.length!==0){var e=this.webGLContext,a=this.gpuTimerExt;if(!a){this.pendingGpuTimerQueries.forEach(function(c){var h=c.query;return e.deleteQuery(h)}),this.pendingGpuTimerQueries=[];return}var i=e.getParameter(a.GPU_DISJOINT_EXT),s=[],o=$(this.pendingGpuTimerQueries),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;if(!e.getQueryParameter(u.query,e.QUERY_RESULT_AVAILABLE)){s.push(u);continue}if(!i){var d=e.getQueryParameter(u.query,e.QUERY_RESULT);console.log("[sigma] DEBUG_gpuTimerQueries: frame #".concat(u.frameId," GPU time = ").concat((d/1e6).toFixed(2),"ms"))}e.deleteQuery(u.query)}}catch(c){o.e(c)}finally{o.f()}this.pendingGpuTimerQueries=s}}},{key:"postEvaluateNode",value:function(e,a,i){var s=e;s.x===void 0&&(s.x=a.x),s.y===void 0&&(s.y=a.y),e.highlighted=i.isHighlighted;for(var o=0,l=this.nodeVariableEntries.length;o<l;o++){var u,d,c=Ee(this.nodeVariableEntries[o],2),h=c[0],g=c[1];s[h]=(u=(d=s[h])!==null&&d!==void 0?d:a[h])!==null&&u!==void 0?u:g.default}}},{key:"addNode",value:function(e){var a=this.internals.graph.getNodeAttributes(e),i=this.stateManager.getNodeState(e),s=this.internals.nodeDataCache[e]||{};if($a(this.stylesDeclaration.nodes,a,i,this.stateManager.graphState,this.internals.graph,s),this.postEvaluateNode(s,a,i),this.nodeReducer){var o=this.nodeReducer(e,s,a,i,this.stateManager.graphState,this.internals.graph);s=K(K({},s),o)}if(typeof s.x!="number"||typeof s.y!="number")throw new Error('Sigma: could not find a valid position (x, y) for node "'.concat(e,'". ')+"Provide coordinates via node attributes, styles, or a nodeReducer.");this.internals.nodeShapeMap?(!s.shape||!(s.shape in this.internals.nodeShapeMap))&&(s.shape=Object.keys(this.internals.nodeShapeMap)[0]):this.nodeShapeSlug&&(s.shape=this.nodeShapeSlug),this.internals.nodeDataCache[e]=s,this.nodeGraphCoords[e]={x:s.x,y:s.y},Gt(this.internals.nodesWithForcedLabels,e,Rt(s)),Gt(this.internals.nodesWithBackdrop,e,Ka(s)),this.itemBuckets.nodes.set(e,s.depth)}},{key:"updateNode",value:function(e){this.addNode(e);var a=this.internals.nodeDataCache[e];this.normalizationFunction.applyTo(a)}},{key:"removeNode",value:function(e){_i(this.pickingState,"node",e),this.itemBuckets.nodes.remove(e),delete this.internals.nodeDataCache[e],delete this.nodeGraphCoords[e],delete this.nodeProgramIndex[e],this.internals.nodeDataTexture.free(e),this.internals.dragManager.removeNode(e),this.stateManager.removeNode(e),this.internals.nodesWithForcedLabels.delete(e),this.internals.nodesWithBackdrop.delete(e)}},{key:"postEvaluateEdge",value:function(e,a){for(var i=e,s=0,o=this.edgeVariableEntries.length;s<o;s++){var l,u,d=Ee(this.edgeVariableEntries[s],2),c=d[0],h=d[1];i[c]=(l=(u=i[c])!==null&&u!==void 0?u:a[c])!==null&&l!==void 0?l:h.default}}},{key:"applyEdgeSpread",value:function(e,a,i){var s;if(!(i.parallelCount<=1)){var o=this.internals.graph.source(e),l=this.internals.graph.target(e),u=o===l,d=u?a.selfLoopPath||a.path:a.parallelPath||a.path,c=d?this.edgePathsByName.get(d):void 0;if(c!=null&&c.spread){var h=(s=a.parallelSpread)!==null&&s!==void 0?s:.25,g=c.spread.compute(i.parallelIndex,i.parallelCount,h);!u&&this.internals.graph.isDirected(e)&&o>l&&(g=-g),a[c.spread.variable]=g}}}},{key:"addEdge",value:function(e){var a=this.internals.graph.getEdgeAttributes(e),i=this.stateManager.getEdgeState(e),s={};if(Va(this.stylesDeclaration.edges,a,i,this.stateManager.graphState,this.internals.graph,s),this.postEvaluateEdge(s,a),this.edgeReducer){var o=this.edgeReducer(e,s,a,i,this.stateManager.graphState,this.internals.graph);s=K(K({},s),o)}this.applyEdgeSpread(e,s,i),this.internals.edgeDataCache[e]=s,Gt(this.internals.edgesWithForcedLabels,e,Rt(s)),this.itemBuckets.edges.set(e,s.depth)}},{key:"updateEdge",value:function(e){this.addEdge(e)}},{key:"removeEdge",value:function(e){this.itemBuckets.edges.remove(e),delete this.internals.edgeDataCache[e],delete this.edgeProgramIndex[e],delete this.edgeTextureIndexCache[e],this.internals.edgeDataTexture.free(e),_i(this.pickingState,"edge",e),this.stateManager.removeEdge(e),this.internals.edgesWithForcedLabels.delete(e)}},{key:"clearNodeIndices",value:function(){var e;this.labelRenderer.resetLabelGrid(),this.autoRescaleFrozen||(this.nodeExtent={x:[0,1],y:[0,1]}),this.internals.nodeDataCache={},this.nodeGraphCoords={},this.nodeProgramIndex={},(e=this.internals.nodeDataTexture)===null||e===void 0||e.clear(),this.internals.nodesWithForcedLabels.clear(),this.internals.nodesWithBackdrop.clear(),this.prevNodeVisibilities={},this.itemBuckets.nodes.clearAll(),this.depthRanges.nodes={},this.nodeBaseDepth={}}},{key:"clearEdgeIndices",value:function(){var e;this.internals.edgeDataCache={},this.edgeProgramIndex={},this.edgeTextureIndexCache={},(e=this.internals.edgeDataTexture)===null||e===void 0||e.clear(),this.internals.edgesWithForcedLabels.clear(),this.itemBuckets.edges.clearAll(),this.depthRanges.edges={},this.edgeBaseDepth={},this.edgeGroups.clear()}},{key:"clearIndices",value:function(){this.clearEdgeIndices(),this.clearNodeIndices()}},{key:"clearNodeState",value:function(){this.labelRenderer.resetFrame(),this.internals.nodesWithBackdrop.clear(),this.internals.dragManager.clear(),this.autoRescaleFrozen=!1,this.stateManager.clearNodes(),Fn(this.pickingState,"node")}},{key:"clearEdgeState",value:function(){this.labelRenderer.clearEdgeLabels(),this.stateManager.clearEdges(),Fn(this.pickingState,"edge")}},{key:"clearState",value:function(){this.clearEdgeState(),this.clearNodeState(),this.stateManager.resetGraphState()}},{key:"addNodeToProgram",value:function(e,a){var i,s=this.internals.nodeDataCache[e];this.internals.nodeDataTexture.allocate(e),(i=this.internals.nodeDataTexture).updateNode.apply(i,[e,s.x,s.y,s.size,this.getNodeShapeId(s)].concat(ce(vr(s)),[s.color]));var o=this.internals.nodeDataTexture.getIndex(e);this.nodeProgram.process(Dt(this.pickingState,"node",e),a,s,o),this.nodeProgramIndex[e]=a}},{key:"addEdgeToProgram",value:function(e,a){var i,s,o=this.internals.edgeDataCache[e],l=this.internals.graph.source(e),u=this.internals.graph.target(e),d=this.internals.edgeDataTexture.allocate(e);this.edgeTextureIndexCache[e]=d;var c=l===u,h=!c&&((i=(s=this.stateManager.getEdgeState(e))===null||s===void 0?void 0:s.parallelCount)!==null&&i!==void 0?i:1)>1,g=this.edgeProgram.resolveEdgeIds(o,c,h),v=g.pathId,b=g.headId,m=g.tailId,f=g.headLengthRatio,x=g.tailLengthRatio;this.internals.edgeDataTexture.updateEdge(e,this.internals.nodeDataTexture.getIndex(l),this.internals.nodeDataTexture.getIndex(u),o.size,f,x,v,b,m),this.edgeProgram.process(Dt(this.pickingState,"edge",e),a,this.internals.nodeDataCache[l],this.internals.nodeDataCache[u],o,d),this.edgeProgramIndex[e]=a}},{key:"getRenderParams",value:function(){return{frameId:this.frameId,matrix:this.matrix,invMatrix:this.invMatrix,width:this.width,height:this.height,pixelRatio:this.internals.pixelRatio,zoomRatio:this.camera.ratio,cameraAngle:this.camera.angle,sizeRatio:1/this.scaleSize(),correctionRatio:this.correctionRatio,downSizingRatio:this.internals.settings.pickingDownSizingRatio,minEdgeThickness:this.internals.settings.minEdgeThickness,antiAliasingFeather:this.internals.settings.antiAliasingFeather,nodePickingPadding:this.internals.settings.nodePickingPadding,edgePickingPadding:this.internals.settings.edgePickingPadding,labelPickingPadding:this.internals.settings.labelPickingPadding,nodeDataTextureUnit:Ci,nodeDataTextureWidth:this.internals.nodeDataTexture.getTextureWidth(),nodeFrameTextureUnit:Di,nodeFrameTextureWidth:this.internals.nodeFrameTexture.getTextureWidth(),edgeDataTextureUnit:ki,edgeDataTextureWidth:this.internals.edgeDataTexture.getTextureWidth(),edgeFrameTextureUnit:Ri,edgeFrameTextureWidth:this.internals.edgeFrameTexture.getTextureWidth(),pickingFrameBuffer:this.pickingFrameBuffer,labelPixelSnapping:this.internals.settings.labelPixelSnapping?1:0}}},{key:"getStagePadding",value:function(){var e=this.internals.settings,a=e.stagePadding,i=e.autoRescale;return i&&a||0}},{key:"getLayerElement",value:function(e){if(e==="mouse")return this.mouseLayer;var a=this.extraElements[e];if(!a)throw new Error('Sigma: layer "'.concat(e,'" does not exist'));return a}},{key:"initWebGLContext",value:function(){var e=this,a=this.createWebGLContext("stage");this.stageCanvas=this.extraElements.stage,this.webGLContext=a,this.stageCanvas.addEventListener("webglcontextlost",function(i){e.webGLContext&&(i.preventDefault(),e.contextLost=!0,e.renderFrame&&(cancelAnimationFrame(e.renderFrame),e.renderFrame=null),e.gpuTimerExt=void 0,e.activeGpuTimerQuery=null,e.pendingGpuTimerQueries=[],e.emit("webglContextLost"))}),this.stageCanvas.addEventListener("webglcontextrestored",function(){requestAnimationFrame(function(){e.webGLContext&&!e.webGLContext.isContextLost()&&e.restoreWebGLContext()})}),this.initPickingFramebuffer()}},{key:"initPickingFramebuffer",value:function(){var e=this.webGLContext,a=e.createFramebuffer();if(!a)throw new Error("Sigma: cannot create picking frame buffer");e.bindFramebuffer(e.FRAMEBUFFER,a);var i=e.createTexture();if(!i)throw new Error("Sigma: cannot create picking texture");e.bindTexture(e.TEXTURE_2D,i),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,i,0);var s=e.createRenderbuffer();if(!s)throw new Error("Sigma: cannot create picking depth buffer");if(e.bindRenderbuffer(e.RENDERBUFFER,s),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,1,1),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,s),e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE)throw new Error("Sigma: picking framebuffer is not complete");e.bindFramebuffer(e.FRAMEBUFFER,null),this.pickingFrameBuffer=a,this.pickingTexture=i,this.pickingDepthBuffer=s}},{key:"initPrograms",value:function(e,a){var i=this,s=this.webGLContext,o=$c(s,this.pickingFrameBuffer,i,e?.nodes,a.antialiasNodes),l=o.nodeProgram,u=o.labelProgram,d=o.backdropProgram,c=o.labelBackgroundProgram,h=o.attachmentProgram,g=o.framePass,v=o.shapeSlug,b=o.shapeNameToIndex,m=o.shapeGlobalIds,f=o.variables;this.nodeProgram=l,this.nodeFramePass=g,this.nodeVariableEntries=Object.entries(f),v&&(this.nodeShapeSlug=v);var x=Vc(s,this.pickingFrameBuffer,i,e?.edges,a.antialiasEdges,e?.nodes),y=x.edgeProgram,p=x.createLabelPrograms,_=x.framePass,T=x.variables,w=x.paths;return this.createEdgeLabelPrograms=p,this.edgeProgram=y,this.edgeFramePass=_,this.edgeVariableEntries=Object.entries(T),this.edgePathsByName=new Map(w.map(function(E){return[E.name,E]})),{labelProgram:u,edgeLabelProgram:null,edgeLabelBackgroundProgram:null,backdropProgram:d,labelBackgroundProgram:c,attachmentProgram:h,nodeShapeMap:b??null,nodeGlobalShapeIds:m??null}}},{key:"restoreWebGLContext",value:function(){var e,a,i,s,o,l=this.internals;this.initPickingFramebuffer(),(e=l.nodeDataTexture)===null||e===void 0||e.restore(),(a=l.nodeFrameTexture)===null||a===void 0||a.restore(),(i=l.edgeDataTexture)===null||i===void 0||i.restore(),(s=l.edgeFrameTexture)===null||s===void 0||s.restore(),(o=l.attachmentManager)===null||o===void 0||o.restore(),l.hoverResolver.reset(),Object.assign(l,this.initPrograms(l.primitives,l.settings));var u=$(this.customLayerPrograms.values()),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;c.program.kill(),c.program=c.factory(this.webGLContext)}}catch(h){u.e(h)}finally{u.f()}this.contextLost=!1,this.emit("webglContextRestored"),this.refresh()}},{key:"createLayer",value:function(e,a){var i=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};if(this.extraElements[e])throw new Error('Sigma: a layer named "'.concat(e,'" already exists'));var s=yn(a,{position:"absolute"},{class:"sigma-".concat(e)});return i.style&&Object.assign(s.style,i.style),this.extraElements[e]=s,"beforeLayer"in i&&i.beforeLayer?this.getLayerElement(i.beforeLayer).before(s):"afterLayer"in i&&i.afterLayer?this.getLayerElement(i.afterLayer).after(s):this.container.appendChild(s),s}},{key:"createCanvas",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.createLayer(e,"canvas",a)}},{key:"createWebGLContext",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=this.createCanvas(e,a);a.hidden&&i.remove();var s=i.getContext("webgl2",K({preserveDrawingBuffer:!1,antialias:!1,depth:!0},a));if(!s)throw new Error("Sigma: WebGL 2 is not supported by your browser. Please use a modern browser (Chrome 56+, Firefox 51+, Safari 15+, Edge 79+).");return s.blendFunc(s.ONE,s.ONE_MINUS_SRC_ALPHA),s}},{key:"killLayer",value:function(e){if(e==="stage"||e==="mouse")throw new Error('Sigma: cannot kill built-in layer "'.concat(e,'"'));var a=this.extraElements[e];if(!a)throw new Error("Sigma: cannot kill layer ".concat(e,", which does not exist"));return a.remove(),delete this.extraElements[e],this}},{key:"getWebGLContext",value:function(){if(!this.webGLContext)throw new Error("Sigma: WebGL context is not available");return this.webGLContext}},{key:"getNodeDataTexture",value:function(){if(!this.internals.nodeDataTexture)throw new Error("Sigma: node data texture is not available");return this.internals.nodeDataTexture}},{key:"getNormalizationFunction",value:function(){return this.normalizationFunction}},{key:"addCustomLayerProgram",value:function(e,a,i){var s;if(!this.depthLayers.includes(a))throw new Error('Sigma: cannot add custom layer program at depth "'.concat(a,'", ')+"it must be declared in primitives.depthLayers. Current layers: ".concat(this.depthLayers.join(", ")));(s=this.customLayerPrograms.get(e))===null||s===void 0||s.program.kill();var o=i(this.webGLContext);return this.customLayerPrograms.set(e,{depth:a,factory:i,program:o}),o.cacheData&&o.cacheData(),this.scheduleRender(),this}},{key:"removeCustomLayerProgram",value:function(e){var a=this.customLayerPrograms.get(e);return a&&(a.program.kill(),this.customLayerPrograms.delete(e),this.scheduleRender()),this}},{key:"getCamera",value:function(){return this.camera}},{key:"setCamera",value:function(e){return this.camera.cancelAnimation(),this.unbindCameraHandlers(),this.camera=e,this.bindCameraHandlers(),this.scheduleRender(),this}},{key:"getContainer",value:function(){return this.container}},{key:"getGraph",value:function(){return this.internals.graph}},{key:"setGraph",value:function(e){return e===this.internals.graph?this:(this.stateManager.pruneNodes(function(a){return e.hasNode(a)}),this.stateManager.pruneEdges(function(a){return e.hasEdge(a)}),this.unbindGraphHandlers(),this.checkEdgesEventsFrame!==null&&(cancelAnimationFrame(this.checkEdgesEventsFrame),this.checkEdgesEventsFrame=null),this.internals.graph=e,this.autoRescaleFrozen=!1,this.bindGraphHandlers(),this.refresh(),this)}},{key:"getMouseCaptor",value:function(){return this.mouseCaptor}},{key:"getTouchCaptor",value:function(){return this.touchCaptor}},{key:"getDimensions",value:function(){return{width:this.width,height:this.height}}},{key:"getGraphDimensions",value:function(){var e=this.customBBox||this.nodeExtent;return{width:e.x[1]-e.x[0]||1,height:e.y[1]-e.y[0]||1}}},{key:"getNodeDisplayData",value:function(e){var a=this.internals.nodeDataCache[e];return a?Object.assign({},a):void 0}},{key:"getEdgeDisplayData",value:function(e){var a=this.internals.edgeDataCache[e];return a?Object.assign({},a):void 0}},{key:"getNodeState",value:function(e){return this.stateManager.getNodeState(e)}},{key:"getEdgeState",value:function(e){return this.stateManager.getEdgeState(e)}},{key:"getGraphState",value:function(){return this.stateManager.getGraphState()}},{key:"setNodeState",value:function(e,a){return this.stateManager.setNodeState(e,a),this}},{key:"setEdgeState",value:function(e,a){return this.stateManager.setEdgeState(e,a),this}},{key:"setGraphState",value:function(e){return this.stateManager.setGraphState(e),this}},{key:"_setPanning",value:function(e){this.stateManager.setGraphState({isPanning:e})}},{key:"_setZooming",value:function(e){this.stateManager.setGraphState({isZooming:e})}},{key:"_hasNodeDrag",value:function(){var e=this.internals.dragManager;return!!(e.pendingNode||e.session)}},{key:"_showGestureHint",value:function(e){var a=this.internals.settings;a.gestureTarget==="shared"&&(this.gestureHint=this.gestureHint||new zh(this.container),this.gestureHint.show(e,a))}},{key:"setNodesState",value:function(e,a){return this.stateManager.setNodesState(e,a),this}},{key:"setEdgesState",value:function(e,a){return this.stateManager.setEdgesState(e,a),this}},{key:"updateContainerCursor",value:function(){var e=this.stateManager.hovered,a=this.resolvedStageStyle.cursor||"";this.container.style.cursor=e&&Th(this.internals,e)||a}},{key:"refreshStageStyle",value:function(){this.resolvedStageStyle=qa(this.stylesDeclaration.stage,this.stateManager.graphState),this.resolvedStageStyle.background!==void 0&&(this.container.style.backgroundColor=this.resolvedStageStyle.background),this.updateContainerCursor()}},{key:"getNodeDisplayedLabels",value:function(){return new Set(this.labelRenderer.displayedNodeLabels)}},{key:"getEdgeDisplayedLabels",value:function(){return new Set(this.labelRenderer.displayedEdgeLabels)}},{key:"getSettings",value:function(){return K({},this.internals.settings)}},{key:"getSetting",value:function(e){return this.internals.settings[e]}},{key:"getStyles",value:function(){return K({},this.stylesDeclaration)}},{key:"getPrimitives",value:function(){return K({},this.internals.primitives)}},{key:"setSetting",value:function(e,a){return this.internals.settings[e]=a,pr(this.internals.settings),this.handleSettingsUpdate(),this.scheduleRefresh(),this}},{key:"updateSetting",value:function(e,a){return this.setSetting(e,a(this.internals.settings[e])),this}},{key:"setSettings",value:function(e){return this.internals.settings=K(K({},this.internals.settings),e),pr(this.internals.settings),this.handleSettingsUpdate(),this.scheduleRefresh(),this}},{key:"resize",value:function(e){var a=this.width,i=this.height;if(this.width=this.container.offsetWidth,this.height=this.container.offsetHeight,this.internals.pixelRatio=Or(),this.width===0)if(this.internals.settings.allowInvalidContainer)this.width=1;else throw new Error("Sigma: Container has no width. You can set the allowInvalidContainer setting to true to stop seeing this error.");if(this.height===0)if(this.internals.settings.allowInvalidContainer)this.height=1;else throw new Error("Sigma: Container has no height. You can set the allowInvalidContainer setting to true to stop seeing this error.");if(!e&&a===this.width&&i===this.height)return this;this.labelRenderer.labelsDirty=!0;for(var s=0,o=[this.mouseLayer].concat(ce(Object.values(this.extraElements)));s<o.length;s++){var l=o[s];l.style.width=this.width+"px",l.style.height=this.height+"px"}return this.webGLContext&&(this.stageCanvas.setAttribute("width",this.width*this.internals.pixelRatio+"px"),this.stageCanvas.setAttribute("height",this.height*this.internals.pixelRatio+"px"),this.webGLContext.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio)),this.emit("resize"),this}},{key:"clear",value:function(){return this.emit("beforeClear"),this.webGLContext.bindFramebuffer(WebGLRenderingContext.FRAMEBUFFER,null),this.webGLContext.clear(WebGLRenderingContext.COLOR_BUFFER_BIT),this.emit("afterClear"),this}},{key:"scheduleStateRefresh",value:function(){this.needToRefreshState=!0,this.scheduleRender()}},{key:"refreshState",value:function(){var e=this,a;this.stateManager.flushGraphStateFlags();var i=this.stateManager.graphStateChanged&&this.internals.nodeStyleAnalysis.dependency==="graph-state",s=this.stateManager.graphStateChanged&&this.edgeStyleAnalysis.dependency==="graph-state",o=!1;if(i)this.internals.graph.forEachNode(function(v){e.refreshNodeState(v)&&(o=!0)});else if(this.internals.nodeStyleAnalysis.dependency!=="static"){var l=$(this.stateManager.dirtyNodes),u;try{for(l.s();!(u=l.n()).done;){var d=u.value;this.refreshNodeState(d)&&(o=!0)}}catch(v){l.e(v)}finally{l.f()}}if(s)this.internals.graph.forEachEdge(function(v){e.refreshEdgeState(v)&&(o=!0)});else if(this.edgeStyleAnalysis.dependency!=="static"){var c=$(this.stateManager.dirtyEdges),h;try{for(c.s();!(h=c.n()).done;){var g=h.value;this.refreshEdgeState(g)&&(o=!0)}}catch(v){c.e(v)}finally{c.f()}}this.stateManager.graphStateChanged&&(a=this.stylesDeclaration)!==null&&a!==void 0&&a.stage&&this.refreshStageStyle(),this.stateManager.clearDirtyTracking(),o&&(this.pendingProcess="full")}},{key:"refreshNodeState",value:function(e){var a=this.internals.nodeDataCache[e];if(!a||this.nodeReducer){var i,s,o,l,u=(i=this.internals.nodeDataCache[e])===null||i===void 0?void 0:i.depth,d=(s=this.internals.nodeDataCache[e])===null||s===void 0?void 0:s.zIndex,c=(o=this.internals.nodeDataCache[e])===null||o===void 0?void 0:o.labelAttachment;this.updateNode(e);var h=this.internals.nodeDataCache[e];this.internals.attachmentManager&&h.labelAttachment!==c&&this.internals.attachmentManager.invalidateNode(e);var g;this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&h.shape&&h.shape in this.internals.nodeShapeMap?g=this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[h.shape]]:g=On(h.shape||"circle"),(l=this.internals.nodeDataTexture).updateNode.apply(l,[e,h.x,h.y,h.size,g].concat(ce(vr(h)),[h.color])),u&&h.depth!==u&&this.updateNodeDepthRanges(e,u,h.depth);var v=this.nodeProgramIndex[e];return v!==void 0&&(this.addNodeToProgram(e,v),this.nodeProgram.invalidateBuffers()),d!==void 0&&h.zIndex!==d}var b=this.internals.graph.getNodeAttributes(e),m=this.stateManager.getNodeState(e),f=a.size,x=a.shape,y=a.depth,p=a.zIndex,_=a.labelAttachment,T=a.rotationAlignment,w=a.labelRotationAlignment,E=a.color;$a(this.stylesDeclaration.nodes,b,m,this.stateManager.graphState,this.internals.graph,a),this.postEvaluateNode(a,b,m);var D=this.nodeGraphCoords[e],R=a.x!==D.x||a.y!==D.y;if(R&&(D.x=a.x,D.y=a.y),this.normalizationFunction.applyTo(a),this.internals.nodeShapeMap?(!a.shape||!(a.shape in this.internals.nodeShapeMap))&&(a.shape=Object.keys(this.internals.nodeShapeMap)[0]):this.nodeShapeSlug&&(a.shape=this.nodeShapeSlug),this.internals.attachmentManager&&a.labelAttachment!==_&&this.internals.attachmentManager.invalidateNode(e),Gt(this.internals.nodesWithForcedLabels,e,Rt(a)),Gt(this.internals.nodesWithBackdrop,e,Ka(a)),R||a.size!==f||a.shape!==x||a.rotationAlignment!==T||a.labelRotationAlignment!==w||a.color!==E){var G,C;this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&a.shape&&a.shape in this.internals.nodeShapeMap?C=this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[a.shape]]:C=On(a.shape||"circle"),(G=this.internals.nodeDataTexture).updateNode.apply(G,[e,a.x,a.y,a.size,C].concat(ce(vr(a)),[a.color]))}this.itemBuckets.nodes.set(e,a.depth),a.depth!==y&&this.updateNodeDepthRanges(e,y,a.depth);var S=this.nodeProgramIndex[e];return S!==void 0&&(this.addNodeToProgram(e,S),this.nodeProgram.invalidateBuffers()),a.zIndex!==p}},{key:"refreshEdgeState",value:function(e){var a=this.internals.edgeDataCache[e];if(!a||this.edgeReducer){var i=a?.depth,s=a?.zIndex;this.updateEdge(e);var o=this.internals.edgeDataCache[e];i&&o.depth!==i&&this.updateEdgeDepthRanges(e,i,o.depth);var l=this.edgeProgramIndex[e];return l!==void 0&&(this.addEdgeToProgram(e,l),this.edgeProgram.invalidateBuffers()),s!==void 0&&o.zIndex!==s}var u=this.internals.graph.getEdgeAttributes(e),d=this.stateManager.getEdgeState(e),c=a.depth,h=a.zIndex,g=a.size,v=a.path,b=a.selfLoopPath,m=a.parallelPath,f=a.head,x=a.tail;Va(this.stylesDeclaration.edges,u,d,this.stateManager.graphState,this.internals.graph,a),this.postEvaluateEdge(a,u),this.applyEdgeSpread(e,a,d),Gt(this.internals.edgesWithForcedLabels,e,Rt(a)),this.itemBuckets.edges.set(e,a.depth),a.depth!==c&&this.updateEdgeDepthRanges(e,c,a.depth);var y=this.edgeProgramIndex[e];if(y!==void 0){var p=a.size!==g||a.path!==v||a.selfLoopPath!==b||a.parallelPath!==m||a.head!==f||a.tail!==x;if(p)this.addEdgeToProgram(e,y),this.edgeProgram.invalidateBuffers();else{var _=this.internals.graph.source(e),T=this.internals.graph.target(e),w=this.internals.nodeDataCache[_],E=this.internals.nodeDataCache[T],D=this.edgeTextureIndexCache[e];this.edgeProgram.process(Dt(this.pickingState,"edge",e),y,w,E,a,D),this.edgeProgram.invalidateBuffers()}}return a.zIndex!==h}},{key:"refresh",value:function(e){var a=this,i=e?.skipIndexation!==void 0?e?.skipIndexation:!1,s=e?.schedule!==void 0?e.schedule:!1,o=!e||!e.partialGraph;if(o)this.clearEdgeIndices(),this.clearNodeIndices(),this.internals.graph.forEachNode(function(w){return a.addNode(w)}),this.edgeGroups.rebuild(),this.internals.graph.forEachEdge(function(w){return a.addEdge(w)}),this.pendingProcess="full";else{for(var l,u,d=((l=e.partialGraph)===null||l===void 0?void 0:l.nodes)||[],c=0,h=d?.length||0;c<h;c++){var g,v,b=""+d[c],m=(g=this.internals.nodeDataCache[b])===null||g===void 0?void 0:g.labelAttachment;if(this.updateNode(b),this.internals.attachmentManager&&((v=this.internals.nodeDataCache[b])!==null&&v!==void 0&&v.labelAttachment||m)&&this.internals.attachmentManager.invalidateNode(b),i){var f=this.nodeProgramIndex[b];if(f===void 0)throw new Error('Sigma: node "'.concat(b,`" can't be repaint`));this.addNodeToProgram(b,f)}}i&&d.length>0&&(this.nodeProgram.invalidateBuffers(),this.labelRenderer.labelsDirty=!0);for(var x=(e==null||(u=e.partialGraph)===null||u===void 0?void 0:u.edges)||[],y=0,p=x.length;y<p;y++){var _=""+x[y];if(this.updateEdge(_),i){var T=this.edgeProgramIndex[_];if(T===void 0)throw new Error('Sigma: edge "'.concat(_,`" can't be repaint`));this.addEdgeToProgram(_,T)}}i&&x.length>0&&(this.edgeProgram.invalidateBuffers(),this.labelRenderer.labelsDirty=!0),!i&&this.pendingProcess!=="full"&&(this.pendingProcess=x.length>0?"full":"nodes")}return s?this.scheduleRender():this.render(),this}},{key:"scheduleRender",value:function(){var e=this;return this.renderFrame||(this.renderFrame=requestAnimationFrame(function(){e.render()})),this}},{key:"scheduleRefresh",value:function(e){return this.refresh(K(K({},e),{},{schedule:!0}))}},{key:"getViewportZoomedState",value:function(e,a){var i=this.camera.getState(),s=i.ratio,o=i.angle,l=i.x,u=i.y,d=this.internals.settings,c=d.minCameraRatio,h=d.maxCameraRatio;typeof h=="number"&&(a=Math.min(a,h)),typeof c=="number"&&(a=Math.max(a,c));var g=a/s,v={x:this.width/2,y:this.height/2},b=this.viewportToFramedGraph(e),m=this.viewportToFramedGraph(v);return{angle:o,x:(b.x-m.x)*(1-g)+l,y:(b.y-m.y)*(1-g)+u,ratio:a}}},{key:"viewRectangle",value:function(){var e=this.viewportToFramedGraph({x:0,y:0}),a=this.viewportToFramedGraph({x:this.width,y:0}),i=this.viewportToFramedGraph({x:0,y:this.height});return{x1:e.x,y1:e.y,x2:a.x,y2:a.y,height:a.y-i.y}}},{key:"framedGraphToViewport",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=!!a.cameraState||!!a.viewportDimensions||!!a.graphDimensions||!!a.padding,s=a.matrix||(i?At(a.cameraState||this.camera.getState(),a.viewportDimensions||this.getDimensions(),a.graphDimensions||this.getGraphDimensions(),a.padding||this.getStagePadding()):this.matrix),o=bn(s,e);return{x:(1+o.x)*this.width/2,y:(1-o.y)*this.height/2}}},{key:"viewportToFramedGraph",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=!!a.cameraState||!!a.viewportDimensions||!!a.graphDimensions||!!a.padding,s=a.matrix||(i?At(a.cameraState||this.camera.getState(),a.viewportDimensions||this.getDimensions(),a.graphDimensions||this.getGraphDimensions(),a.padding||this.getStagePadding(),!0):this.invMatrix),o=bn(s,{x:e.x/this.width*2-1,y:1-e.y/this.height*2});return isNaN(o.x)&&(o.x=0),isNaN(o.y)&&(o.y=0),o}},{key:"viewportToGraph",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.normalizationFunction.inverse(this.viewportToFramedGraph(e,a))}},{key:"graphToViewport",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.framedGraphToViewport(this.normalizationFunction(e),a)}},{key:"graphToFramedGraph",value:function(e){return this.normalizationFunction(e)}},{key:"framedGraphToGraph",value:function(e){return this.normalizationFunction.inverse(e)}},{key:"getGraphToViewportRatio",value:function(){var e={x:0,y:0},a={x:1,y:1},i=Math.sqrt(Math.pow(e.x-a.x,2)+Math.pow(e.y-a.y,2)),s=this.graphToViewport(e),o=this.graphToViewport(a),l=Math.sqrt(Math.pow(s.x-o.x,2)+Math.pow(s.y-o.y,2));return l/i}},{key:"computeNodeExtent",value:function(){var e=this.nodeGraphCoords,a=Object.keys(e);if(!a.length)return{x:[0,1],y:[0,1]};for(var i=1/0,s=-1/0,o=1/0,l=-1/0,u=0,d=a.length;u<d;u++){var c=e[a[u]],h=c.x,g=c.y;h<i&&(i=h),h>s&&(s=h),g<o&&(o=g),g>l&&(l=g)}return{x:[i,s],y:[o,l]}}},{key:"getBBox",value:function(){return this.nodeExtent}},{key:"getCustomBBox",value:function(){return this.customBBox}},{key:"setCustomBBox",value:function(e){return this.customBBox=e,this.scheduleRender(),this}},{key:"kill",value:function(){var e,a,i,s,o;this.emit("kill"),this.removeAllListeners(),this.camera.cancelAnimation(),this.unbindCameraHandlers(),window.removeEventListener("resize",this.activeListeners.handleResize),this.mouseCaptor.kill(),this.touchCaptor.kill(),this.internals.hoverResolver.kill(),this.unbindGraphHandlers(),this.clearIndices(),this.clearState(),this.internals.nodeDataCache={},this.internals.edgeDataCache={},this.renderFrame&&(cancelAnimationFrame(this.renderFrame),this.renderFrame=null);for(var l=this.container;l.firstChild;)l.removeChild(l.firstChild);this.nodeProgram.kill(),this.nodeFramePass.kill(),this.edgeProgram.kill(),this.edgeFramePass.kill(),this.internals.labelProgram.kill(),(e=this.internals.edgeLabelProgram)===null||e===void 0||e.kill(),(a=this.internals.edgeLabelBackgroundProgram)===null||a===void 0||a.kill(),this.internals.backdropProgram.kill(),this.internals.labelBackgroundProgram.kill(),(i=this.internals.attachmentProgram)===null||i===void 0||i.kill(),(s=this.internals.attachmentManager)===null||s===void 0||s.kill(),this.internals.attachmentProgram=null,this.internals.attachmentManager=null;var u=$(this.customLayerPrograms.values()),d;try{for(u.s();!(d=u.n()).done;){var c=d.value.program;c.kill()}}catch(v){u.e(v)}finally{u.f()}if(this.customLayerPrograms.clear(),this.sdfAtlas&&(this.sdfAtlas=null),this.internals.nodeDataTexture&&(this.internals.nodeDataTexture.kill(),this.internals.nodeDataTexture=null),this.internals.nodeFrameTexture&&(this.internals.nodeFrameTexture.kill(),this.internals.nodeFrameTexture=null),this.internals.edgeDataTexture&&(this.internals.edgeDataTexture.kill(),this.internals.edgeDataTexture=null),this.internals.edgeFrameTexture&&(this.internals.edgeFrameTexture.kill(),this.internals.edgeFrameTexture=null),this.webGLContext){var h;(h=this.webGLContext.getExtension("WEBGL_lose_context"))===null||h===void 0||h.loseContext(),this.webGLContext=null}(o=this.gestureHint)===null||o===void 0||o.kill(),this.gestureHint=null,this.mouseLayer.remove();for(var g in this.extraElements)this.extraElements[g].remove();this.extraElements={}}},{key:"scaleSize",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:1,a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:this.camera.ratio;return e/this.internals.settings.zoomToSizeRatioFunction(a)*(this.getSetting("itemSizesReference")==="positions"?a*this.graphToViewportRatio:1)}},{key:"getStageCanvas",value:function(){return this.stageCanvas}},{key:"getMouseLayer",value:function(){return this.mouseLayer}}])})(la),Vh=$h,_r,Li;function hs(){if(Li)return _r;Li=1;function r(t){return!t||typeof t!="object"||typeof t=="function"||Array.isArray(t)||t instanceof Set||t instanceof Map||t instanceof RegExp||t instanceof Date}function n(t,e){t=t||{};var a={};for(var i in e){var s=t[i],o=e[i];if(!r(o)){a[i]=n(s,o);continue}s===void 0?a[i]=o:a[i]=s}return a}return _r=n,_r}var Tr,Pi;function qh(){if(Pi)return Tr;Pi=1;var r=er();return Tr=function(t){if(!r(t))throw new Error("graphology-utils/infer-type: expecting a valid graphology instance.");var e=t.type;return e!=="mixed"?e:t.directedSize===0&&t.undirectedSize===0||t.directedSize>0&&t.undirectedSize>0?"mixed":t.directedSize>0?"directed":"undirected"},Tr}var Sr,Ii;function fs(){if(Ii)return Sr;Ii=1;function r(n){if(typeof n!="function")throw new Error("obliterator/iterator: expecting a function!");this.next=n}return typeof Symbol<"u"&&(r.prototype[Symbol.iterator]=function(){return this}),r.of=function(){var n=arguments,t=n.length,e=0;return new r(function(){return e>=t?{done:!0}:{done:!1,value:n[e++]}})},r.empty=function(){var n=new r(function(){return{done:!0}});return n},r.fromSequence=function(n){var t=0,e=n.length;return new r(function(){return t>=e?{done:!0}:{done:!1,value:n[t++]}})},r.is=function(n){return n instanceof r?!0:typeof n=="object"&&n!==null&&typeof n.next=="function"},Sr=r,Sr}var Er={},Fi;function xa(){return Fi||(Fi=1,(function(r){var n=Math.pow(2,8)-1,t=Math.pow(2,16)-1,e=Math.pow(2,32)-1,a=Math.pow(2,7)-1,i=Math.pow(2,15)-1,s=Math.pow(2,31)-1;r.getPointerArray=function(l){var u=l-1;if(u<=n)return Uint8Array;if(u<=t)return Uint16Array;if(u<=e)return Uint32Array;throw new Error("mnemonist: Pointer Array of size > 4294967295 is not supported.")},r.getSignedPointerArray=function(l){var u=l-1;return u<=a?Int8Array:u<=i?Int16Array:u<=s?Int32Array:Float64Array},r.getNumberType=function(l){return l===(l|0)?Math.sign(l)===-1?l<=127&&l>=-128?Int8Array:l<=32767&&l>=-32768?Int16Array:Int32Array:l<=255?Uint8Array:l<=65535?Uint16Array:Uint32Array:Float64Array};var o={Uint8Array:1,Int8Array:2,Uint16Array:3,Int16Array:4,Uint32Array:5,Int32Array:6,Float32Array:7,Float64Array:8};r.getMinimalRepresentation=function(l,u){var d=null,c=0,h,g,v,b,m;for(b=0,m=l.length;b<m;b++)v=u?u(l[b]):l[b],g=r.getNumberType(v),h=o[g.name],h>c&&(c=h,d=g);return d},r.isTypedArray=function(l){return typeof ArrayBuffer<"u"&&ArrayBuffer.isView(l)},r.concat=function(){var l=0,u,d,c;for(u=0,c=arguments.length;u<c;u++)l+=arguments[u].length;var h=new arguments[0].constructor(l);for(u=0,d=0;u<c;u++)h.set(arguments[u],d),d+=arguments[u].length;return h},r.indices=function(l){for(var u=r.getPointerArray(l),d=new u(l),c=0;c<l;c++)d[c]=c;return d}})(Er)),Er}var wr,Ni;function Xh(){if(Ni)return wr;Ni=1;var r=fs(),n=xa().getPointerArray;function t(e,a){arguments.length<2&&(a=e,e=Array);var i=n(a);this.size=0,this.length=a,this.dense=new i(a),this.sparse=new i(a),this.vals=new e(a)}return t.prototype.clear=function(){this.size=0},t.prototype.has=function(e){var a=this.sparse[e];return a<this.size&&this.dense[a]===e},t.prototype.get=function(e){var a=this.sparse[e];if(a<this.size&&this.dense[a]===e)return this.vals[a]},t.prototype.set=function(e,a){var i=this.sparse[e];return i<this.size&&this.dense[i]===e?(this.vals[i]=a,this):(this.dense[this.size]=e,this.sparse[e]=this.size,this.vals[this.size]=a,this.size++,this)},t.prototype.delete=function(e){var a=this.sparse[e];return a>=this.size||this.dense[a]!==e?!1:(a=this.dense[this.size-1],this.dense[this.sparse[e]]=a,this.sparse[a]=this.sparse[e],this.size--,!0)},t.prototype.forEach=function(e,a){a=arguments.length>1?a:this;for(var i=0;i<this.size;i++)e.call(a,this.vals[i],this.dense[i])},t.prototype.keys=function(){var e=this.size,a=this.dense,i=0;return new r(function(){if(i<e){var s=a[i];return i++,{value:s}}return{done:!0}})},t.prototype.values=function(){var e=this.size,a=this.vals,i=0;return new r(function(){if(i<e){var s=a[i];return i++,{value:s}}return{done:!0}})},t.prototype.entries=function(){var e=this.size,a=this.dense,i=this.vals,s=0;return new r(function(){if(s<e){var o=[a[s],i[s]];return s++,{value:o}}return{done:!0}})},typeof Symbol<"u"&&(t.prototype[Symbol.iterator]=t.prototype.entries),t.prototype.inspect=function(){for(var e=new Map,a=0;a<this.size;a++)e.set(this.dense[a],this.vals[a]);return Object.defineProperty(e,"constructor",{value:t,enumerable:!1}),e.length=this.length,this.vals.constructor!==Array&&(e.type=this.vals.constructor.name),e},typeof Symbol<"u"&&(t.prototype[Symbol.for("nodejs.util.inspect.custom")]=t.prototype.inspect),wr=t,wr}var Ar,Gi;function Yh(){if(Gi)return Ar;Gi=1;var r=fs(),n=xa().getPointerArray;function t(e){var a=n(e);this.start=0,this.size=0,this.capacity=e,this.dense=new a(e),this.sparse=new a(e)}return t.prototype.clear=function(){this.start=0,this.size=0},t.prototype.has=function(e){if(this.size===0)return!1;var a=this.sparse[e],i=a<this.capacity&&a>=this.start&&a<this.start+this.size||a<(this.start+this.size)%this.capacity;return i&&this.dense[a]===e},t.prototype.enqueue=function(e){var a=this.sparse[e];if(this.size!==0){var i=a<this.capacity&&a>=this.start&&a<this.start+this.size||a<(this.start+this.size)%this.capacity;if(i&&this.dense[a]===e)return this}return a=(this.start+this.size)%this.capacity,this.dense[a]=e,this.sparse[e]=a,this.size++,this},t.prototype.dequeue=function(){if(this.size!==0){var e=this.start;this.size--,this.start++,this.start===this.capacity&&(this.start=0);var a=this.dense[e];return this.sparse[a]=this.capacity,a}},t.prototype.forEach=function(e,a){a=arguments.length>1?a:this;for(var i=this.capacity,s=this.size,o=this.start,l=0;l<s;)e.call(a,this.dense[o],l,this),o++,l++,o===i&&(o=0)},t.prototype.values=function(){var e=this.dense,a=this.capacity,i=this.size,s=this.start,o=0;return new r(function(){if(o>=i)return{done:!0};var l=e[s];return s++,o++,s===a&&(s=0),{value:l,done:!1}})},typeof Symbol<"u"&&(t.prototype[Symbol.iterator]=t.prototype.values),t.prototype.inspect=function(){var e=[];return this.forEach(function(a){e.push(a)}),Object.defineProperty(e,"constructor",{value:t,enumerable:!1}),e.capacity=this.capacity,e},typeof Symbol<"u"&&(t.prototype[Symbol.for("nodejs.util.inspect.custom")]=t.prototype.inspect),Ar=t,Ar}var Rr,zi;function Kh(){if(zi)return Rr;zi=1;function r(t){return function(e){return typeof e!="number"&&(e=e.length),Math.floor(t()*e)}}var n=r(Math.random);return n.createRandomIndex=r,Rr=n,Rr}var Gn={},cn={},Mi;function gs(){if(Mi)return cn;Mi=1;function r(e){return typeof e!="number"||isNaN(e)?1:e}function n(e,a){var i={},s=function(u){return typeof u>"u"?a:u};typeof a=="function"&&(s=a);var o=function(u){return s(u[e])},l=function(){return s(void 0)};return typeof e=="string"?(i.fromAttributes=o,i.fromGraph=function(u,d){return o(u.getNodeAttributes(d))},i.fromEntry=function(u,d){return o(d)}):typeof e=="function"?(i.fromAttributes=function(){throw new Error("graphology-utils/getters/createNodeValueGetter: irrelevant usage.")},i.fromGraph=function(u,d){return s(e(d,u.getNodeAttributes(d)))},i.fromEntry=function(u,d){return s(e(u,d))}):(i.fromAttributes=l,i.fromGraph=l,i.fromEntry=l),i}function t(e,a){var i={},s=function(u){return typeof u>"u"?a:u};typeof a=="function"&&(s=a);var o=function(u){return s(u[e])},l=function(){return s(void 0)};return typeof e=="string"?(i.fromAttributes=o,i.fromGraph=function(u,d){return o(u.getEdgeAttributes(d))},i.fromEntry=function(u,d){return o(d)},i.fromPartialEntry=i.fromEntry,i.fromMinimalEntry=i.fromEntry):typeof e=="function"?(i.fromAttributes=function(){throw new Error("graphology-utils/getters/createEdgeValueGetter: irrelevant usage.")},i.fromGraph=function(u,d){var c=u.extremities(d);return s(e(d,u.getEdgeAttributes(d),c[0],c[1],u.getNodeAttributes(c[0]),u.getNodeAttributes(c[1]),u.isUndirected(d)))},i.fromEntry=function(u,d,c,h,g,v,b){return s(e(u,d,c,h,g,v,b))},i.fromPartialEntry=function(u,d,c,h){return s(e(u,d,c,h))},i.fromMinimalEntry=function(u,d){return s(e(u,d))}):(i.fromAttributes=l,i.fromGraph=l,i.fromEntry=l,i.fromMinimalEntry=l),i}return cn.createNodeValueGetter=n,cn.createEdgeValueGetter=t,cn.createEdgeWeightGetter=function(e){return t(e,r)},cn}var Wi;function Zh(){if(Wi)return Gn;Wi=1;var r=xa(),n=hs(),t=gs().createEdgeWeightGetter,e=Symbol.for("nodejs.util.inspect.custom"),a={getEdgeWeight:"weight",keepDendrogram:!1,resolution:1};function i(o,l){l=n(l,a);var u=l.resolution,d=t(l.getEdgeWeight).fromEntry,c=(o.size-o.selfLoopCount)*2,h=r.getPointerArray(c),g=r.getPointerArray(o.order+1),v=l.getEdgeWeight?Float64Array:r.getPointerArray(o.size*2);this.C=o.order,this.M=0,this.E=c,this.U=0,this.resolution=u,this.level=0,this.graph=o,this.nodes=new Array(o.order),this.keepDendrogram=l.keepDendrogram,this.neighborhood=new g(c),this.weights=new v(c),this.loops=new v(o.order),this.starts=new h(o.order+1),this.belongings=new g(o.order),this.dendrogram=[],this.mapping=null,this.counts=new g(o.order),this.unused=new g(o.order),this.totalWeights=new v(o.order);var b={},m,f=0,x=0,y=this;o.forEachNode(function(p){y.nodes[f]=p,b[p]=f,x+=o.undirectedDegreeWithoutSelfLoops(p),y.starts[f]=x,y.belongings[f]=f,y.counts[f]=1,f++}),o.forEachEdge(function(p,_,T,w,E,D,R){if(m=d(p,_,T,w,E,D,R),T=b[T],w=b[w],y.M+=m,T===w)y.totalWeights[T]+=m*2,y.loops[T]=m*2;else{y.totalWeights[T]+=m,y.totalWeights[w]+=m;var G=--y.starts[T],C=--y.starts[w];y.neighborhood[G]=w,y.neighborhood[C]=T,y.weights[G]=m,y.weights[C]=m}}),this.starts[f]=this.E,this.keepDendrogram?this.dendrogram.push(this.belongings.slice()):this.mapping=this.belongings.slice()}i.prototype.isolate=function(o,l){var u=this.belongings[o];if(this.counts[u]===1)return u;var d=this.unused[--this.U],c=this.loops[o];return this.totalWeights[u]-=l+c,this.totalWeights[d]+=l+c,this.belongings[o]=d,this.counts[u]--,this.counts[d]++,d},i.prototype.move=function(o,l,u){var d=this.belongings[o],c=this.loops[o];this.totalWeights[d]-=l+c,this.totalWeights[u]+=l+c,this.belongings[o]=u;var h=this.counts[d]--===1;this.counts[u]++,h&&(this.unused[this.U++]=d)},i.prototype.computeNodeDegree=function(o){var l,u,d,c=0;for(l=this.starts[o],u=this.starts[o+1];l<u;l++)d=this.weights[l],c+=d;return c},i.prototype.expensiveIsolate=function(o){var l=this.computeNodeDegree(o);return this.isolate(o,l)},i.prototype.expensiveMove=function(o,l){var u=this.computeNodeDegree(o);this.move(o,u,l)},i.prototype.zoomOut=function(){var o=new Array(this.C-this.U),l={},u=this.nodes.length,d=0,c=0,h,g,v,b,m,f,x,y,p;for(h=0,v=this.C;h<v;h++)f=this.belongings[h],f in l||(l[f]=d,o[d]={adj:{},totalWeights:this.totalWeights[f],internalWeights:0},d++),this.belongings[h]=l[f];var _,T;if(this.keepDendrogram){for(_=this.dendrogram[this.level],T=new(r.getPointerArray(d))(u),h=0;h<u;h++)T[h]=this.belongings[_[h]];this.dendrogram.push(T)}else for(h=0;h<u;h++)this.mapping[h]=this.belongings[this.mapping[h]];for(h=0,v=this.C;h<v;h++)for(f=this.belongings[h],y=o[f],p=y.adj,y.internalWeights+=this.loops[h],g=this.starts[h],b=this.starts[h+1];g<b;g++){if(m=this.neighborhood[g],x=this.belongings[m],f===x){y.internalWeights+=this.weights[g];continue}x in p||(p[x]=0),p[x]+=this.weights[g]}for(this.C=d,m=0,f=0;f<d;f++){y=o[f],p=y.adj,f=+f,this.totalWeights[f]=y.totalWeights,this.loops[f]=y.internalWeights,this.counts[f]=1,this.starts[f]=m,this.belongings[f]=f;for(x in p)this.neighborhood[m]=+x,this.weights[m]=p[x],c++,m++}return this.starts[d]=c,this.E=c,this.U=0,this.level++,l},i.prototype.modularity=function(){var o,l,u,d,c,h=0,g=this.M*2,v=new Float64Array(this.C);for(u=0;u<this.C;u++)for(o=this.belongings[u],v[o]+=this.loops[u],d=this.starts[u],c=this.starts[u+1];d<c;d++)l=this.belongings[this.neighborhood[d]],o===l&&(v[o]+=this.weights[d]);for(u=0;u<this.C;u++)h+=v[u]/g-Math.pow(this.totalWeights[u]/g,2)*this.resolution;return h},i.prototype.delta=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u/c-h*l*this.resolution/(2*c*c)},i.prototype.deltaWithOwnCommunity=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u/c-(h-l)*l*this.resolution/(2*c*c)},i.prototype.fastDelta=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u-l*h*this.resolution/(2*c)},i.prototype.fastDeltaWithOwnCommunity=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u-l*(h-l)*this.resolution/(2*c)},i.prototype.bounds=function(o){return[this.starts[o],this.starts[o+1]]},i.prototype.project=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.starts[d],o.starts[d+1])).map(function(c){return o.nodes[c]})}),l},i.prototype.collect=function(o){arguments.length<1&&(o=this.level);var l={},u=this.keepDendrogram?this.dendrogram[o]:this.mapping,d,c;for(d=0,c=u.length;d<c;d++)l[this.nodes[d]]=u[d];return l},i.prototype.assign=function(o,l){arguments.length<2&&(l=this.level);var u=this.keepDendrogram?this.dendrogram[l]:this.mapping,d,c;for(d=0,c=u.length;d<c;d++)this.graph.setNodeAttribute(this.nodes[d],o,u[d])},i.prototype[e]=function(){var o={};Object.defineProperty(o,"constructor",{value:i,enumerable:!1}),o.C=this.C,o.M=this.M,o.E=this.E,o.U=this.U,o.resolution=this.resolution,o.level=this.level,o.nodes=this.nodes,o.starts=this.starts.slice(0,o.C+1);var l=["neighborhood","weights"],u=["counts","loops","belongings","totalWeights"],d=this;return l.forEach(function(c){o[c]=d[c].slice(0,o.E)}),u.forEach(function(c){o[c]=d[c].slice(0,o.C)}),o.unused=this.unused.slice(0,this.U),this.keepDendrogram?o.dendrogram=this.dendrogram:o.mapping=this.mapping,o};function s(o,l){l=n(l,a);var u=l.resolution,d=t(l.getEdgeWeight).fromEntry,c=(o.size-o.selfLoopCount)*2,h=r.getPointerArray(c),g=r.getPointerArray(o.order+1),v=l.getEdgeWeight?Float64Array:r.getPointerArray(o.size*2);this.C=o.order,this.M=0,this.E=c,this.U=0,this.resolution=u,this.level=0,this.graph=o,this.nodes=new Array(o.order),this.keepDendrogram=l.keepDendrogram,this.neighborhood=new g(c),this.weights=new v(c),this.loops=new v(o.order),this.starts=new h(o.order+1),this.offsets=new h(o.order),this.belongings=new g(o.order),this.dendrogram=[],this.counts=new g(o.order),this.unused=new g(o.order),this.totalInWeights=new v(o.order),this.totalOutWeights=new v(o.order);var b={},m,f=0,x=0,y=this;o.forEachNode(function(p){y.nodes[f]=p,b[p]=f,x+=o.outDegreeWithoutSelfLoops(p),y.starts[f]=x,x+=o.inDegreeWithoutSelfLoops(p),y.offsets[f]=x,y.belongings[f]=f,y.counts[f]=1,f++}),o.forEachEdge(function(p,_,T,w,E,D,R){if(m=d(p,_,T,w,E,D,R),T=b[T],w=b[w],y.M+=m,T===w)y.loops[T]+=m,y.totalInWeights[T]+=m,y.totalOutWeights[T]+=m;else{y.totalOutWeights[T]+=m,y.totalInWeights[w]+=m;var G=--y.starts[T],C=--y.offsets[w];y.neighborhood[G]=w,y.neighborhood[C]=T,y.weights[G]=m,y.weights[C]=m}}),this.starts[f]=this.E,this.keepDendrogram?this.dendrogram.push(this.belongings.slice()):this.mapping=this.belongings.slice()}return s.prototype.bounds=i.prototype.bounds,s.prototype.inBounds=function(o){return[this.offsets[o],this.starts[o+1]]},s.prototype.outBounds=function(o){return[this.starts[o],this.offsets[o]]},s.prototype.project=i.prototype.project,s.prototype.projectIn=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.offsets[d],o.starts[d+1])).map(function(c){return o.nodes[c]})}),l},s.prototype.projectOut=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.starts[d],o.offsets[d])).map(function(c){return o.nodes[c]})}),l},s.prototype.isolate=function(o,l,u){var d=this.belongings[o];if(this.counts[d]===1)return d;var c=this.unused[--this.U],h=this.loops[o];return this.totalInWeights[d]-=l+h,this.totalInWeights[c]+=l+h,this.totalOutWeights[d]-=u+h,this.totalOutWeights[c]+=u+h,this.belongings[o]=c,this.counts[d]--,this.counts[c]++,c},s.prototype.move=function(o,l,u,d){var c=this.belongings[o],h=this.loops[o];this.totalInWeights[c]-=l+h,this.totalInWeights[d]+=l+h,this.totalOutWeights[c]-=u+h,this.totalOutWeights[d]+=u+h,this.belongings[o]=d;var g=this.counts[c]--===1;this.counts[d]++,g&&(this.unused[this.U++]=c)},s.prototype.computeNodeInDegree=function(o){var l,u,d,c=0;for(l=this.offsets[o],u=this.starts[o+1];l<u;l++)d=this.weights[l],c+=d;return c},s.prototype.computeNodeOutDegree=function(o){var l,u,d,c=0;for(l=this.starts[o],u=this.offsets[o];l<u;l++)d=this.weights[l],c+=d;return c},s.prototype.expensiveMove=function(o,l){var u=this.computeNodeInDegree(o),d=this.computeNodeOutDegree(o);this.move(o,u,d,l)},s.prototype.zoomOut=function(){var o=new Array(this.C-this.U),l={},u=this.nodes.length,d=0,c=0,h,g,v,b,m,f,x,y,p,_,T,w,E;for(h=0,v=this.C;h<v;h++)f=this.belongings[h],f in l||(l[f]=d,o[d]={inAdj:{},outAdj:{},totalInWeights:this.totalInWeights[f],totalOutWeights:this.totalOutWeights[f],internalWeights:0},d++),this.belongings[h]=l[f];var D,R;if(this.keepDendrogram){for(D=this.dendrogram[this.level],R=new(r.getPointerArray(d))(u),h=0;h<u;h++)R[h]=this.belongings[D[h]];this.dendrogram.push(R)}else for(h=0;h<u;h++)this.mapping[h]=this.belongings[this.mapping[h]];for(h=0,v=this.C;h<v;h++)for(f=this.belongings[h],p=this.offsets[h],y=o[f],w=y.inAdj,E=y.outAdj,y.internalWeights+=this.loops[h],g=this.starts[h],b=this.starts[h+1];g<b;g++){if(m=this.neighborhood[g],x=this.belongings[m],_=g<p,T=_?E:w,f===x){_&&(y.internalWeights+=this.weights[g]);continue}x in T||(T[x]=0),T[x]+=this.weights[g]}for(this.C=d,m=0,f=0;f<d;f++){y=o[f],w=y.inAdj,E=y.outAdj,f=+f,this.totalInWeights[f]=y.totalInWeights,this.totalOutWeights[f]=y.totalOutWeights,this.loops[f]=y.internalWeights,this.counts[f]=1,this.starts[f]=m,this.belongings[f]=f;for(x in E)this.neighborhood[m]=+x,this.weights[m]=E[x],c++,m++;this.offsets[f]=m;for(x in w)this.neighborhood[m]=+x,this.weights[m]=w[x],c++,m++}return this.starts[d]=c,this.E=c,this.U=0,this.level++,l},s.prototype.modularity=function(){var o,l,u,d,c,h=0,g=this.M,v=new Float64Array(this.C);for(u=0;u<this.C;u++)for(o=this.belongings[u],v[o]+=this.loops[u],d=this.starts[u],c=this.offsets[u];d<c;d++)l=this.belongings[this.neighborhood[d]],o===l&&(v[o]+=this.weights[d]);for(u=0;u<this.C;u++)h+=v[u]/g-this.totalInWeights[u]*this.totalOutWeights[u]/Math.pow(g,2)*this.resolution;return h},s.prototype.delta=function(o,l,u,d,c){var h=this.M,g=this.totalInWeights[c],v=this.totalOutWeights[c],b=this.loops[o];return l+=b,u+=b,d/h-(u*g+l*v)*this.resolution/(h*h)},s.prototype.deltaWithOwnCommunity=function(o,l,u,d,c){var h=this.M,g=this.totalInWeights[c],v=this.totalOutWeights[c],b=this.loops[o];return l+=b,u+=b,d/h-(u*(g-l)+l*(v-u))*this.resolution/(h*h)},s.prototype.collect=i.prototype.collect,s.prototype.assign=i.prototype.assign,s.prototype[e]=function(){var o={};Object.defineProperty(o,"constructor",{value:s,enumerable:!1}),o.C=this.C,o.M=this.M,o.E=this.E,o.U=this.U,o.resolution=this.resolution,o.level=this.level,o.nodes=this.nodes,o.starts=this.starts.slice(0,o.C+1);var l=["neighborhood","weights"],u=["counts","offsets","loops","belongings","totalInWeights","totalOutWeights"],d=this;return l.forEach(function(c){o[c]=d[c].slice(0,o.E)}),u.forEach(function(c){o[c]=d[c].slice(0,o.C)}),o.unused=this.unused.slice(0,this.U),this.keepDendrogram?o.dendrogram=this.dendrogram:o.mapping=this.mapping,o},Gn.UndirectedLouvainIndex=i,Gn.DirectedLouvainIndex=s,Gn}var Dr,Bi;function Qh(){if(Bi)return Dr;Bi=1;var r=hs(),n=er(),t=qh(),e=Xh(),a=Yh(),i=Kh().createRandomIndex,s=Zh(),o=s.UndirectedLouvainIndex,l=s.DirectedLouvainIndex,u={nodeCommunityAttribute:"community",getEdgeWeight:"weight",fastLocalMoves:!0,randomWalk:!0,resolution:1,rng:Math.random};function d(f,x,y){var p=f.get(x);typeof p>"u"&&(p=0),p+=y,f.set(x,p)}var c=1e-10;function h(f,x,y,p,_){return Math.abs(p-_)<c?f===x?!1:y>f:p>_}function g(f,x,y){var p=new o(x,{getEdgeWeight:y.getEdgeWeight,keepDendrogram:f,resolution:y.resolution}),_=i(y.rng),T=!0,w=!0,E,D,R=new e(Float64Array,p.C),G,C,S,F,z,P,A,k,N,M,V,j,U,X,O,J,ae=0,le=0,fe=[],oe,te;for(y.fastLocalMoves&&(G=new a(p.C));T;){if(M=p.C,T=!1,w=!0,y.fastLocalMoves){for(te=0,P=y.randomWalk?_(M):0,A=0;A<M;A++,P++)k=P%M,G.enqueue(k);for(;G.size!==0;){for(k=G.dequeue(),le++,V=0,R.clear(),E=p.belongings[k],C=p.starts[k],S=p.starts[k+1];C<S;C++)N=p.neighborhood[C],F=p.weights[C],D=p.belongings[N],V+=F,d(R,D,F);for(X=p.fastDeltaWithOwnCommunity(k,V,R.get(E)||0,E),U=E,z=0;z<R.size;z++)D=R.dense[z],D!==E&&(j=R.vals[z],ae++,J=p.fastDelta(k,V,j,D),O=h(U,E,D,J,X),O&&(X=J,U=D));if(X<0){if(U=p.isolate(k,V),U===E)continue}else{if(U===E)continue;p.move(k,V,U)}for(T=!0,te++,C=p.starts[k],S=p.starts[k+1];C<S;C++)N=p.neighborhood[C],D=p.belongings[N],D!==U&&G.enqueue(N)}fe.push(te)}else for(oe=[],fe.push(oe);w;){for(w=!1,te=0,P=y.randomWalk?_(M):0,A=0;A<M;A++,P++){for(k=P%M,le++,V=0,R.clear(),E=p.belongings[k],C=p.starts[k],S=p.starts[k+1];C<S;C++)N=p.neighborhood[C],F=p.weights[C],D=p.belongings[N],V+=F,d(R,D,F);for(X=p.fastDeltaWithOwnCommunity(k,V,R.get(E)||0,E),U=E,z=0;z<R.size;z++)D=R.dense[z],D!==E&&(j=R.vals[z],ae++,J=p.fastDelta(k,V,j,D),O=h(U,E,D,J,X),O&&(X=J,U=D));if(X<0){if(U=p.isolate(k,V),U===E)continue}else{if(U===E)continue;p.move(k,V,U)}w=!0,te++}oe.push(te),T=w||T}T&&p.zoomOut()}var ie={index:p,deltaComputations:ae,nodesVisited:le,moves:fe};return ie}function v(f,x,y){var p=new l(x,{getEdgeWeight:y.getEdgeWeight,keepDendrogram:f,resolution:y.resolution}),_=i(y.rng),T=!0,w=!0,E,D,R=new e(Float64Array,p.C),G,C,S,F,z,P,A,k,N,M,V,j,U,X,O,J,ae,le,fe,oe=0,te=0,ie=[],ye,Z;for(y.fastLocalMoves&&(G=new a(p.C));T;){if(j=p.C,T=!1,w=!0,y.fastLocalMoves){for(Z=0,k=y.randomWalk?_(j):0,N=0;N<j;N++,k++)M=k%j,G.enqueue(M);for(;G.size!==0;){for(M=G.dequeue(),te++,U=0,X=0,R.clear(),E=p.belongings[M],C=p.starts[M],S=p.starts[M+1],F=p.offsets[M];C<S;C++)z=C<F,V=p.neighborhood[C],P=p.weights[C],D=p.belongings[V],z?X+=P:U+=P,d(R,D,P);for(ae=p.deltaWithOwnCommunity(M,U,X,R.get(E)||0,E),J=E,A=0;A<R.size;A++)D=R.dense[A],D!==E&&(O=R.vals[A],oe++,fe=p.delta(M,U,X,O,D),le=h(J,E,D,fe,ae),le&&(ae=fe,J=D));if(ae<0){if(J=p.isolate(M,U,X),J===E)continue}else{if(J===E)continue;p.move(M,U,X,J)}for(T=!0,Z++,C=p.starts[M],S=p.starts[M+1];C<S;C++)V=p.neighborhood[C],D=p.belongings[V],D!==J&&G.enqueue(V)}ie.push(Z)}else for(ye=[],ie.push(ye);w;){for(w=!1,Z=0,k=y.randomWalk?_(j):0,N=0;N<j;N++,k++){for(M=k%j,te++,U=0,X=0,R.clear(),E=p.belongings[M],C=p.starts[M],S=p.starts[M+1],F=p.offsets[M];C<S;C++)z=C<F,V=p.neighborhood[C],P=p.weights[C],D=p.belongings[V],z?X+=P:U+=P,d(R,D,P);for(ae=p.deltaWithOwnCommunity(M,U,X,R.get(E)||0,E),J=E,A=0;A<R.size;A++)D=R.dense[A],D!==E&&(O=R.vals[A],oe++,fe=p.delta(M,U,X,O,D),le=h(J,E,D,fe,ae),le&&(ae=fe,J=D));if(ae<0){if(J=p.isolate(M,U,X),J===E)continue}else{if(J===E)continue;p.move(M,U,X,J)}w=!0,Z++}ye.push(Z),T=w||T}T&&p.zoomOut()}var q={index:p,deltaComputations:oe,nodesVisited:te,moves:ie};return q}function b(f,x,y,p){if(!n(y))throw new Error("graphology-communities-louvain: the given graph is not a valid graphology instance.");var _=t(y);if(_==="mixed")throw new Error("graphology-communities-louvain: cannot run the algorithm on a true mixed graph.");p=r(p,u);var T=0;if(y.size===0){if(f){y.forEachNode(function(C){y.setNodeAttribute(C,p.nodeCommunityAttribute,T++)});return}var w={};return y.forEachNode(function(C){w[C]=T++}),x?{communities:w,count:y.order,deltaComputations:0,dendrogram:null,level:0,modularity:NaN,moves:null,nodesVisited:0,resolution:p.resolution}:w}var E=_==="undirected"?g:v,D=E(x,y,p),R=D.index;if(!x){if(f){R.assign(p.nodeCommunityAttribute);return}return R.collect()}var G={count:R.C,deltaComputations:D.deltaComputations,dendrogram:R.dendrogram,level:R.level,modularity:R.modularity(),moves:D.moves,nodesVisited:D.nodesVisited,resolution:p.resolution};return f?(R.assign(p.nodeCommunityAttribute),G):(G.communities=R.collect(),G)}var m=b.bind(null,!1,!1);return m.assign=b.bind(null,!0,!1),m.detailed=b.bind(null,!1,!0),m.defaults=u,Dr=m,Dr}var Jh=Qh();const ef=Qr(Jh);var Cr,Oi;function tf(){if(Oi)return Cr;Oi=1;var r=0,n=1,t=2,e=3,a=4,i=5,s=6,o=7,l=8,u=9,d=0,c=1,h=2,g=0,v=1,b=2,m=3,f=4,x=5,y=6,p=7,_=8,T=3,w=10,E=3,D=9,R=10;return Cr=function(C,S,F){var z,P,A,k,N,M,V,j,U,X,O=S.length,J=F.length,ae=C.adjustSizes,le=C.barnesHutTheta*C.barnesHutTheta,fe,oe,te,ie,ye,Z,q,B=[];for(A=0;A<O;A+=w)S[A+a]=S[A+t],S[A+i]=S[A+e],S[A+t]=0,S[A+e]=0;if(C.outboundAttractionDistribution){for(fe=0,A=0;A<O;A+=w)fe+=S[A+s];fe/=O/w}if(C.barnesHutOptimize){var ve=1/0,ge=-1/0,H=1/0,se=-1/0,de,ee,De;for(A=0;A<O;A+=w)ve=Math.min(ve,S[A+r]),ge=Math.max(ge,S[A+r]),H=Math.min(H,S[A+n]),se=Math.max(se,S[A+n]);var Ne=ge-ve,We=se-H;for(Ne>We?(H-=(Ne-We)/2,se=H+Ne):(ve-=(We-Ne)/2,ge=ve+We),B[0+g]=-1,B[0+v]=(ve+ge)/2,B[0+b]=(H+se)/2,B[0+m]=Math.max(ge-ve,se-H),B[0+f]=-1,B[0+x]=-1,B[0+y]=0,B[0+p]=0,B[0+_]=0,z=1,A=0;A<O;A+=w)for(P=0,De=T;;)if(B[P+x]>=0){S[A+r]<B[P+v]?S[A+n]<B[P+b]?de=B[P+x]:de=B[P+x]+D:S[A+n]<B[P+b]?de=B[P+x]+D*2:de=B[P+x]+D*3,B[P+p]=(B[P+p]*B[P+y]+S[A+r]*S[A+s])/(B[P+y]+S[A+s]),B[P+_]=(B[P+_]*B[P+y]+S[A+n]*S[A+s])/(B[P+y]+S[A+s]),B[P+y]+=S[A+s],P=de;continue}else if(B[P+g]<0){B[P+g]=A;break}else{if(B[P+x]=z*D,j=B[P+m]/2,U=B[P+x],B[U+g]=-1,B[U+v]=B[P+v]-j,B[U+b]=B[P+b]-j,B[U+m]=j,B[U+f]=U+D,B[U+x]=-1,B[U+y]=0,B[U+p]=0,B[U+_]=0,U+=D,B[U+g]=-1,B[U+v]=B[P+v]-j,B[U+b]=B[P+b]+j,B[U+m]=j,B[U+f]=U+D,B[U+x]=-1,B[U+y]=0,B[U+p]=0,B[U+_]=0,U+=D,B[U+g]=-1,B[U+v]=B[P+v]+j,B[U+b]=B[P+b]-j,B[U+m]=j,B[U+f]=U+D,B[U+x]=-1,B[U+y]=0,B[U+p]=0,B[U+_]=0,U+=D,B[U+g]=-1,B[U+v]=B[P+v]+j,B[U+b]=B[P+b]+j,B[U+m]=j,B[U+f]=B[P+f],B[U+x]=-1,B[U+y]=0,B[U+p]=0,B[U+_]=0,z+=4,S[B[P+g]+r]<B[P+v]?S[B[P+g]+n]<B[P+b]?de=B[P+x]:de=B[P+x]+D:S[B[P+g]+n]<B[P+b]?de=B[P+x]+D*2:de=B[P+x]+D*3,B[P+y]=S[B[P+g]+s],B[P+p]=S[B[P+g]+r],B[P+_]=S[B[P+g]+n],B[de+g]=B[P+g],B[P+g]=-1,S[A+r]<B[P+v]?S[A+n]<B[P+b]?ee=B[P+x]:ee=B[P+x]+D:S[A+n]<B[P+b]?ee=B[P+x]+D*2:ee=B[P+x]+D*3,de===ee)if(De--){P=de;continue}else{De=T;break}B[ee+g]=A;break}}if(C.barnesHutOptimize)for(oe=C.scalingRatio,A=0;A<O;A+=w)for(P=0;;)if(B[P+x]>=0)if(Z=Math.pow(S[A+r]-B[P+p],2)+Math.pow(S[A+n]-B[P+_],2),X=B[P+m],4*X*X/Z<le){if(te=S[A+r]-B[P+p],ie=S[A+n]-B[P+_],ae===!0?Z>0?(q=oe*S[A+s]*B[P+y]/Z,S[A+t]+=te*q,S[A+e]+=ie*q):Z<0&&(q=-oe*S[A+s]*B[P+y]/Math.sqrt(Z),S[A+t]+=te*q,S[A+e]+=ie*q):Z>0&&(q=oe*S[A+s]*B[P+y]/Z,S[A+t]+=te*q,S[A+e]+=ie*q),P=B[P+f],P<0)break;continue}else{P=B[P+x];continue}else{if(M=B[P+g],M>=0&&M!==A&&(te=S[A+r]-S[M+r],ie=S[A+n]-S[M+n],Z=te*te+ie*ie,ae===!0?Z>0?(q=oe*S[A+s]*S[M+s]/Z,S[A+t]+=te*q,S[A+e]+=ie*q):Z<0&&(q=-oe*S[A+s]*S[M+s]/Math.sqrt(Z),S[A+t]+=te*q,S[A+e]+=ie*q):Z>0&&(q=oe*S[A+s]*S[M+s]/Z,S[A+t]+=te*q,S[A+e]+=ie*q)),P=B[P+f],P<0)break;continue}else for(oe=C.scalingRatio,k=0;k<O;k+=w)for(N=0;N<k;N+=w)te=S[k+r]-S[N+r],ie=S[k+n]-S[N+n],ae===!0?(Z=Math.sqrt(te*te+ie*ie)-S[k+l]-S[N+l],Z>0?(q=oe*S[k+s]*S[N+s]/Z/Z,S[k+t]+=te*q,S[k+e]+=ie*q,S[N+t]-=te*q,S[N+e]-=ie*q):Z<0&&(q=100*oe*S[k+s]*S[N+s],S[k+t]+=te*q,S[k+e]+=ie*q,S[N+t]-=te*q,S[N+e]-=ie*q)):(Z=Math.sqrt(te*te+ie*ie),Z>0&&(q=oe*S[k+s]*S[N+s]/Z/Z,S[k+t]+=te*q,S[k+e]+=ie*q,S[N+t]-=te*q,S[N+e]-=ie*q));for(U=C.gravity/C.scalingRatio,oe=C.scalingRatio,A=0;A<O;A+=w)q=0,te=S[A+r],ie=S[A+n],Z=Math.sqrt(Math.pow(te,2)+Math.pow(ie,2)),C.strongGravityMode?Z>0&&(q=oe*S[A+s]*U):Z>0&&(q=oe*S[A+s]*U/Z),S[A+t]-=te*q,S[A+e]-=ie*q;for(oe=1*(C.outboundAttractionDistribution?fe:1),V=0;V<J;V+=E)k=F[V+d],N=F[V+c],j=F[V+h],ye=Math.pow(j,C.edgeWeightInfluence),te=S[k+r]-S[N+r],ie=S[k+n]-S[N+n],ae===!0?(Z=Math.sqrt(te*te+ie*ie)-S[k+l]-S[N+l],C.linLogMode?C.outboundAttractionDistribution?Z>0&&(q=-oe*ye*Math.log(1+Z)/Z/S[k+s]):Z>0&&(q=-oe*ye*Math.log(1+Z)/Z):C.outboundAttractionDistribution?Z>0&&(q=-oe*ye/S[k+s]):Z>0&&(q=-oe*ye)):(Z=Math.sqrt(Math.pow(te,2)+Math.pow(ie,2)),C.linLogMode?C.outboundAttractionDistribution?Z>0&&(q=-oe*ye*Math.log(1+Z)/Z/S[k+s]):Z>0&&(q=-oe*ye*Math.log(1+Z)/Z):C.outboundAttractionDistribution?(Z=1,q=-oe*ye/S[k+s]):(Z=1,q=-oe*ye)),Z>0&&(S[k+t]+=te*q,S[k+e]+=ie*q,S[N+t]-=te*q,S[N+e]-=ie*q);var ze,he,pe,Se,He,$e;if(ae===!0)for(A=0;A<O;A+=w)S[A+u]!==1&&(ze=Math.sqrt(Math.pow(S[A+t],2)+Math.pow(S[A+e],2)),ze>R&&(S[A+t]=S[A+t]*R/ze,S[A+e]=S[A+e]*R/ze),he=S[A+s]*Math.sqrt((S[A+a]-S[A+t])*(S[A+a]-S[A+t])+(S[A+i]-S[A+e])*(S[A+i]-S[A+e])),pe=Math.sqrt((S[A+a]+S[A+t])*(S[A+a]+S[A+t])+(S[A+i]+S[A+e])*(S[A+i]+S[A+e]))/2,Se=.1*Math.log(1+pe)/(1+Math.sqrt(he)),He=S[A+r]+S[A+t]*(Se/C.slowDown),S[A+r]=He,$e=S[A+n]+S[A+e]*(Se/C.slowDown),S[A+n]=$e);else for(A=0;A<O;A+=w)S[A+u]!==1&&(he=S[A+s]*Math.sqrt((S[A+a]-S[A+t])*(S[A+a]-S[A+t])+(S[A+i]-S[A+e])*(S[A+i]-S[A+e])),pe=Math.sqrt((S[A+a]+S[A+t])*(S[A+a]+S[A+t])+(S[A+i]+S[A+e])*(S[A+i]+S[A+e]))/2,Se=S[A+o]*Math.log(1+pe)/(1+Math.sqrt(he)),S[A+o]=Math.min(1,Math.sqrt(Se*(Math.pow(S[A+t],2)+Math.pow(S[A+e],2))/(1+Math.sqrt(he)))),He=S[A+r]+S[A+t]*(Se/C.slowDown),S[A+r]=He,$e=S[A+n]+S[A+e]*(Se/C.slowDown),S[A+n]=$e);return{}},Cr}var st={},Ui;function nf(){if(Ui)return st;Ui=1;var r=10,n=3;return st.assign=function(t){t=t||{};var e=Array.prototype.slice.call(arguments).slice(1),a,i,s;for(a=0,s=e.length;a<s;a++)if(e[a])for(i in e[a])t[i]=e[a][i];return t},st.validateSettings=function(t){return"linLogMode"in t&&typeof t.linLogMode!="boolean"?{message:"the `linLogMode` setting should be a boolean."}:"outboundAttractionDistribution"in t&&typeof t.outboundAttractionDistribution!="boolean"?{message:"the `outboundAttractionDistribution` setting should be a boolean."}:"adjustSizes"in t&&typeof t.adjustSizes!="boolean"?{message:"the `adjustSizes` setting should be a boolean."}:"edgeWeightInfluence"in t&&typeof t.edgeWeightInfluence!="number"?{message:"the `edgeWeightInfluence` setting should be a number."}:"scalingRatio"in t&&!(typeof t.scalingRatio=="number"&&t.scalingRatio>=0)?{message:"the `scalingRatio` setting should be a number >= 0."}:"strongGravityMode"in t&&typeof t.strongGravityMode!="boolean"?{message:"the `strongGravityMode` setting should be a boolean."}:"gravity"in t&&!(typeof t.gravity=="number"&&t.gravity>=0)?{message:"the `gravity` setting should be a number >= 0."}:"slowDown"in t&&!(typeof t.slowDown=="number"||t.slowDown>=0)?{message:"the `slowDown` setting should be a number >= 0."}:"barnesHutOptimize"in t&&typeof t.barnesHutOptimize!="boolean"?{message:"the `barnesHutOptimize` setting should be a boolean."}:"barnesHutTheta"in t&&!(typeof t.barnesHutTheta=="number"&&t.barnesHutTheta>=0)?{message:"the `barnesHutTheta` setting should be a number >= 0."}:null},st.graphToByteArrays=function(t,e){var a=t.order,i=t.size,s={},o,l=new Float32Array(a*r),u=new Float32Array(i*n);return o=0,t.forEachNode(function(d,c){s[d]=o,l[o]=c.x,l[o+1]=c.y,l[o+2]=0,l[o+3]=0,l[o+4]=0,l[o+5]=0,l[o+6]=1,l[o+7]=1,l[o+8]=c.size||1,l[o+9]=c.fixed?1:0,o+=r}),o=0,t.forEachEdge(function(d,c,h,g,v,b,m){var f=s[h],x=s[g],y=e(d,c,h,g,v,b,m);l[f+6]+=y,l[x+6]+=y,u[o]=f,u[o+1]=x,u[o+2]=y,o+=n}),{nodes:l,edges:u}},st.assignLayoutChanges=function(t,e,a){var i=0;t.updateEachNodeAttributes(function(s,o){return o.x=e[i],o.y=e[i+1],i+=r,a?a(s,o):o})},st.readGraphPositions=function(t,e){var a=0;t.forEachNode(function(i,s){e[a]=s.x,e[a+1]=s.y,a+=r})},st.collectLayoutChanges=function(t,e,a){for(var i=t.nodes(),s={},o=0,l=0,u=e.length;o<u;o+=r){if(a){var d=Object.assign({},t.getNodeAttributes(i[l]));d.x=e[o],d.y=e[o+1],d=a(i[l],d),s[i[l]]={x:d.x,y:d.y}}else s[i[l]]={x:e[o],y:e[o+1]};l++}return s},st.createWorker=function(e){var a=window.URL||window.webkitURL,i=e.toString(),s=a.createObjectURL(new Blob(["("+i+").call(this);"],{type:"text/javascript"})),o=new Worker(s);return a.revokeObjectURL(s),o},st}var kr,ji;function rf(){return ji||(ji=1,kr={linLogMode:!1,outboundAttractionDistribution:!1,adjustSizes:!1,edgeWeightInfluence:1,scalingRatio:1,strongGravityMode:!1,gravity:1,slowDown:1,barnesHutOptimize:!1,barnesHutTheta:.5}),kr}var Lr,Hi;function af(){if(Hi)return Lr;Hi=1;var r=er(),n=gs().createEdgeWeightGetter,t=tf(),e=nf(),a=rf();function i(l,u,d){if(!r(u))throw new Error("graphology-layout-forceatlas2: the given graph is not a valid graphology instance.");typeof d=="number"&&(d={iterations:d});var c=d.iterations;if(typeof c!="number")throw new Error("graphology-layout-forceatlas2: invalid number of iterations.");if(c<=0)throw new Error("graphology-layout-forceatlas2: you should provide a positive number of iterations.");var h=n("getEdgeWeight"in d?d.getEdgeWeight:"weight").fromEntry,g=typeof d.outputReducer=="function"?d.outputReducer:null,v=e.assign({},a,d.settings),b=e.validateSettings(v);if(b)throw new Error("graphology-layout-forceatlas2: "+b.message);var m=e.graphToByteArrays(u,h),f;for(f=0;f<c;f++)t(v,m.nodes,m.edges);if(l){e.assignLayoutChanges(u,m.nodes,g);return}return e.collectLayoutChanges(u,m.nodes)}function s(l){var u=typeof l=="number"?l:l.order;return{barnesHutOptimize:u>2e3,strongGravityMode:!0,gravity:.05,scalingRatio:10,slowDown:1+Math.log(u)}}var o=i.bind(null,!1);return o.assign=i.bind(null,!0),o.inferSettings=s,Lr=o,Lr}var of=af();const sf=Qr(of);function vs(r){let n=2166136261;for(let t=0;t<r.length;t+=1)n^=r.charCodeAt(t),n=Math.imul(n,16777619);return(n>>>0)/4294967295}function Pr(r,n=14){const t=r.replace(/\s+/g," ").trim();return t.length<=n?t:`${t.slice(0,n-1)}…`}function lf(r,n){if(n.length<2)return!1;const t=new Map;for(const i of r)i.domain_id&&t.set(i.domain_id,(t.get(i.domain_id)??0)+1);if(t.size<2)return!1;let e=0,a=0;for(const i of t.values())i>=3&&(e+=1),i<=1&&(a+=1);return e<2?!1:a<=Math.max(4,Math.floor(t.size*.4))}function uf(r,n,t){const e=new Map;for(const d of n)e.set(d.id,d);const a=[],i=[];for(const d of n)r.hasNode(d.id)&&(r.degree(d.id)>0?a.push(d.id):i.push(d.id));const s={},o={},l=[];if(lf(n.map(d=>({domain_id:d.domainId??null})),t)){const d=new Map,c=new Map;t.forEach((v,b)=>{d.set(v.id,b%6),c.set(v.id,v.name)});const h=new Map;for(const v of n){if(!r.hasNode(v.id))continue;const b=v.domainId&&c.has(v.domainId)?v.domainId:"unassigned",m=d.get(b)??5;s[v.id]=b,o[v.id]=m,h.set(b,(h.get(b)??0)+1)}return[...h.entries()].sort((v,b)=>b[1]-v[1]).forEach(([v,b],m)=>{l.push({id:v,label:v==="unassigned"?"未归类概念":c.get(v)??v,paletteIdx:d.get(v)??m%6,count:b,source:"domain",isIsolatedGroup:!1})}),{communities:l,nodeCommunityId:s,nodePaletteIdx:o,connectedCount:a.length,isolatedCount:i.length}}if(a.length>0){const d=new Set(a),c=new Te({type:"undirected",multi:!1});for(const y of a)c.addNode(y);r.forEachEdge((y,p,_,T)=>{d.has(_)&&d.has(T)&&_!==T&&(c.hasEdge(_,T)||c.addEdge(_,T))});let h={};if(c.size>0)try{h=ef(c,{resolution:.9})}catch{h={}}const g=new Map;for(const y of a){const p=h[y]??0,_=g.get(p)??[];_.push(y),g.set(p,_)}const v=[...g.entries()].sort((y,p)=>p[1].length-y[1].length),b=v.length>10,m=new Map;let f=0;for(const[,y]of v)if(b&&(y.length<=4||f>=10)){const p=e.get(y[0]),_=p?.sourceGraphId||"misc",T=p?.sourceGraphTitle,w=`louvain-micro-${_}`,E=m.get(w);E?E.members.push(...y):m.set(w,{members:[...y],fallbackLabel:T?`${Pr(T,11)} · 关联片段`:"关联微簇"})}else{const p=`louvain-${f}`;f+=1,m.set(p,{members:[...y]})}[...m.entries()].sort((y,p)=>p[1].members.length-y[1].members.length).forEach(([y,p],_)=>{const T=_%6;let w=p.fallbackLabel||`主题簇 ${_+1}`;if(!p.fallbackLabel){let E=-1;for(const D of p.members){const R=e.get(D),G=r.degree(D)*3+(R?.mentions??1);G>E&&R?.label&&(E=G,w=`${Pr(R.label,12)} 簇`)}}for(const E of p.members)s[E]=y,o[E]=T;l.push({id:y,label:w,paletteIdx:T,count:p.members.length,source:"louvain",isIsolatedGroup:!1})})}if(i.length>0){const d=new Map;for(const g of i){const v=e.get(g),b=v?.sourceGraphId||"unassigned",m=v?.sourceGraphTitle?`${Pr(v.sourceGraphTitle,12)} · 待连线`:"待连线概念",f=d.get(b);f?f.members.push(g):d.set(b,{title:m,members:[g]})}const c=[...d.entries()].sort((g,v)=>v[1].members.length-g[1].members.length),h=l.length;c.forEach(([g,v],b)=>{const m=`isolated-${g}`,f=(h+b)%6;for(const x of v.members)s[x]=m,o[x]=f;l.push({id:m,label:v.title,paletteIdx:f,count:v.members.length,source:"isolated",isIsolatedGroup:!0})})}return{communities:l,nodeCommunityId:s,nodePaletteIdx:o,connectedCount:a.length,isolatedCount:i.length}}function df(r,n,t,e=10){const a=n.length;if(!(a<2))for(let i=0;i<e;i+=1){let s=!1;for(let o=0;o<a;o+=1){const l=n[o],u=r.get(l),d=t.get(l)??6;for(let c=o+1;c<a;c+=1){const h=n[c],g=r.get(h),v=t.get(h)??6,b=d+v;let m=g.x-u.x,f=g.y-u.y,x=m*m+f*f;if(x>=b*b)continue;if(s=!0,x<1e-6){const w=vs(`${l}:${h}`)*Math.PI*2;m=Math.cos(w)*.1,f=Math.sin(w)*.1,x=m*m+f*f}const y=Math.sqrt(x),p=(b-y)*.48,_=m/y,T=f/y;u.x-=_*p,u.y-=T*p,g.x+=_*p,g.y+=T*p}}if(!s)break}}function cf(r,n){const t=r.nodes();if(t.length===0)return 100;if(t.length===1)return r.setNodeAttribute(t[0],"x",0),r.setNodeAttribute(t[0],"y",0),60;const e=new Set,a=[],i=[];for(const v of t){if(e.has(v))continue;if(r.degree(v)===0){e.add(v),i.push(v);continue}const b=[],m=[v];for(e.add(v);m.length>0;){const f=m.shift();b.push(f);for(const x of r.neighbors(f))e.has(x)||(e.add(x),m.push(x))}a.push(b)}a.sort((v,b)=>b.length-v.length);const s=[],o=new Map,l=Math.PI*(3-Math.sqrt(5));for(const v of a){const b=new Map,m=new Map;if(v.length===2)b.set(v[0],{x:-12,y:0}),b.set(v[1],{x:12,y:0});else{const E=new Te({type:"undirected",multi:!1}),D=new Set(v),R=new Map;for(const S of v){const F=n[S]||"default";R.has(F)||R.set(F,R.size)}const G=Math.max(1,R.size);v.forEach((S,F)=>{const z=r.degree(S),P=n[S]||"default",k=(R.get(P)??0)/G*Math.PI*2,N=10+Math.sqrt(F+1)*11,M=k+F*l*.35+vs(S)*.4;E.addNode(S,{x:Math.cos(M)*N,y:Math.sin(M)*N}),m.set(S,6.2+Math.min(8,Math.sqrt(z)*2.1))}),r.forEachEdge((S,F,z,P)=>{D.has(z)&&D.has(P)&&z!==P&&(E.hasEdge(z,P)||E.addEdge(z,P))});const C=v.length>120?130:v.length>35?160:180;sf.assign(E,{iterations:C,settings:{gravity:v.length<=14?1.15:.72,scalingRatio:v.length<=14?12:15+Math.sqrt(v.length)*1.8,barnesHutOptimize:v.length>90,strongGravityMode:!1,slowDown:1.5,adjustSizes:!1,outboundAttractionDistribution:!0}}),E.forEachNode((S,F)=>{b.set(S,{x:Number.isFinite(F.x)?F.x:0,y:Number.isFinite(F.y)?F.y:0})}),df(b,v,m,v.length>100?8:14)}let f=0,x=0;for(const E of b.values())f+=E.x,x+=E.y;const y=f/v.length,p=x/v.length;let _=14;for(const E of b.values()){E.x-=y,E.y-=p;const D=Math.hypot(E.x,E.y)+9;D>_&&(_=D)}let T=0,w=0;if(s.length>0){const E=v.length<=2?12:16,D=s[0].radius,R=Math.max(18,Math.min(34,D*.14));let G=!1;for(let C=1;C<=4500;C+=1){const S=C*l+s.length*.37,F=_+E+Math.sqrt(C)*R,z=Math.cos(S)*F,P=Math.sin(S)*F;let A=!1;for(const k of s){const N=k.radius+_+E;if(Math.hypot(z-k.cx,P-k.cy)<N){A=!0;break}}if(!A){T=z,w=P,G=!0;break}}if(!G){let C=D;for(const z of s){const P=Math.hypot(z.cx,z.cy)+z.radius;P>C&&(C=P)}const S=s.length*l,F=C+_+E;T=Math.cos(S)*F,w=Math.sin(S)*F}}if(v.length===2&&(T!==0||w!==0)){const E=Math.atan2(w,T)+Math.PI/2;b.set(v[0],{x:Math.cos(E)*10,y:Math.sin(E)*10}),b.set(v[1],{x:-Math.cos(E)*10,y:-Math.sin(E)*10})}s.push({cx:T,cy:w,radius:_});for(const[E,D]of b.entries())o.set(E,{x:T+D.x,y:w+D.y})}let u=0;if(o.size>0){let v=1/0,b=-1/0,m=1/0,f=-1/0;for(const p of o.values())p.x<v&&(v=p.x),p.x>b&&(b=p.x),p.y<m&&(m=p.y),p.y>f&&(f=p.y);const x=(v+b)/2,y=(m+f)/2;for(const p of o.values()){p.x-=x,p.y-=y;const _=Math.hypot(p.x,p.y);_>u&&(u=_)}}if(i.length>0){const v=new Map;for(const m of i){const f=n[m]||"isolated-unassigned",x=v.get(f)??[];x.push(m),v.set(f,x)}const b=[...v.entries()].sort((m,f)=>f[1].length-m[1].length);if(o.size===0){let m=0;for(const[,f]of b)for(const x of f){const y=14+Math.sqrt(m+1)*14,p=m*l;o.set(x,{x:Math.cos(p)*y,y:Math.sin(p)*y}),m+=1}}else{const m=i.length,f=Math.max(u+36,70),x=16;let y=-Math.PI*.75;for(const[,p]of b){const _=p.length/m,T=b.length>1?.14:0,w=Math.max(.28,_*(Math.PI*2-T*b.length));let E=p.length,D=0,R=0;for(;E>0;){const G=f+R*x,C=Math.max(x,G*w),S=Math.max(1,Math.floor(C/x)),F=Math.min(E,S);for(let z=0;z<F;z+=1){const P=p[D],A=F===1?.5:z/(F-1),k=y+A*w;o.set(P,{x:Math.cos(k)*G,y:Math.sin(k)*G}),D+=1}E-=F,R+=1}y+=w+T}}}let d=1/0,c=-1/0,h=1/0,g=-1/0;for(const[v,b]of o.entries())r.setNodeAttribute(v,"x",b.x),r.setNodeAttribute(v,"y",b.y),b.x<d&&(d=b.x),b.x>c&&(c=b.x),b.y<h&&(h=b.y),b.y>g&&(g=b.y);return Number.isFinite(d)&&Number.isFinite(c)?Math.max(24,c-d,g-h):100}function $i(r,n){return typeof r=="number"?r:(_e(r)==="object"&&r!==null&&"attribute"in r,n)}function hf(r){var n={},t=n.cornerRadius,e=n.rotation,a=$i(t,0),i=$i(e,0),s=`
`.concat($o,`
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
`);return{name:"diamond",glsl:s,uniforms:[{name:"u_cornerRadius",type:"float",value:a},{name:"u_rotation",type:"float",value:i}],inradiusFactor:Math.SQRT1_2}}function ff(r){var n={},t=n.segments,e=t===void 0?16:t,a=`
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
`;return{name:"curved",segments:e,glsl:a,uniforms:[],attributes:[{name:"curvature",size:1,type:WebGL2RenderingContext.FLOAT}],variables:{curvature:{type:"number",default:0}},spread:{variable:"curvature",compute:function(s,o,l){return(s-(o-1)/2)*l}}}}function gf(r){var n=r??{},t=n.lengthRatio,e=t===void 0?5:t,a=n.widthRatio,i=a===void 0?4:a,s=n.margin,o=s===void 0?0:s,l=`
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
`;return{name:"arrow",glsl:l,length:e,widthFactor:i,margin:o,uniforms:[],attributes:[]}}function qr(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function vf(r){if(Array.isArray(r))return qr(r)}function pf(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function mf(r,n){if(r){if(typeof r=="string")return qr(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?qr(r,n):void 0}}function bf(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Ot(r){return vf(r)||pf(r)||mf(r)||bf()}function Xn(r){"@babel/helpers - typeof";return Xn=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(n){return typeof n}:function(n){return n&&typeof Symbol=="function"&&n.constructor===Symbol&&n!==Symbol.prototype?"symbol":typeof n},Xn(r)}function Xr(r){return Xn(r)==="object"&&r!==null&&"attribute"in r}function ps(r){return typeof r=="string"}function Hn(r){return Xn(r)==="object"&&r!==null&&"attribute"in r}function yf(r){var n=r.filter(function(m){return m.fill}).length,t=Re(n||1),e=r.flatMap(function(m,f){if(m.fill)return[];var x=m.size,y=m.mode,p=y==="pixels",_;return Hn(x)?_="v_borderSize_".concat(f+1):_=Re(typeof x=="number"?x:0),p?["  float borderSize_".concat(f+1," = ").concat(_," * context.pixelToUV;")]:["  float borderSize_".concat(f+1," = context.shapeHalfSize * ").concat(_,";")]}).join(`
`),a=r.flatMap(function(m,f){return m.fill?[]:["borderSize_".concat(f+1)]}).join(" + "),i=a||"0.0",s=r.flatMap(function(m,f){return m.fill?["  float borderSize_".concat(f+1," = fillBorderSize;")]:[]}).join(`
`),o=r.map(function(m,f){return"  float boundary_".concat(f+1," = boundary_").concat(f," - borderSize_").concat(f+1,";")}).join(`
`),l=r.map(function(m,f){var x=m.color;return Xr(x)?"  vec4 borderColor_".concat(f+1," = v_borderColor_").concat(f+1,";"):"  vec4 borderColor_".concat(f+1," = u_borderColor_").concat(f+1,";")}).join(`
`),u=r.map(function(m,f){return"  borderColor_".concat(f+1,`.a *= bias;
  if (borderSize_`).concat(f+1," <= 2.0 * context.aaWidth) { borderColor_").concat(f+1," = ").concat(f===0?"borderColor_1":"borderColor_".concat(f),"; }")}).join(`
`),d=r.map(function(m,f){return f===0?`if (context.sdf > boundary_1) {
    color = borderColor_1;
  } else `:"if (context.sdf > boundary_".concat(f,` - 2.0 * context.aaWidth) {
    color = mix(borderColor_`).concat(f+1,", borderColor_").concat(f,", (context.sdf - boundary_").concat(f,` + 2.0 * context.aaWidth) / (2.0 * context.aaWidth));
  } else if (context.sdf > boundary_`).concat(f+1,`) {
    color = borderColor_`).concat(f+1,`;
  } else `)}).join(""),c=[].concat(Ot(r.flatMap(function(m,f){var x=m.color;return Xr(x)?["vec4 v_borderColor_".concat(f+1)]:[]})),Ot(r.flatMap(function(m,f){var x=m.size;return Hn(x)?["float v_borderSize_".concat(f+1)]:[]}))),h=r.flatMap(function(m,f){var x=m.color;return ps(x)?["vec4 u_borderColor_".concat(f+1)]:[]}),g=[].concat(Ot(c),Ot(h)).join(", "),v=Hn(r[0].size),b=`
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
`);return b}function xf(r){var n,t=(n=r?.borders)!==null&&n!==void 0?n:[];if(t.length===0)return{name:"border",uniforms:[],attributes:[],glsl:"vec4 layer_border() { return vec4(0.0); }"};var e=WebGL2RenderingContext,a=e.UNSIGNED_BYTE,i=e.FLOAT,s=t.flatMap(function(l,u){var d=l.color;return ps(d)?[{name:"u_borderColor_".concat(u+1),type:"vec4",value:su(d)}]:[]}),o=[].concat(Ot(t.flatMap(function(l,u){var d=l.color;return Xr(d)?[{name:"borderColor_".concat(u+1),size:4,type:a,normalized:!0,source:d.attribute,defaultValue:d.default}]:[]})),Ot(t.flatMap(function(l,u){var d=l.size;return Hn(d)?[{name:"borderSize_".concat(u+1),size:1,type:i,source:d.attribute,defaultValue:d.default}]:[]})));return{name:"border",uniforms:s,attributes:o,glsl:yf(t)}}function Yr(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function _f(r){if(Array.isArray(r))return Yr(r)}function Tf(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function ms(r,n){if(r){if(typeof r=="string")return Yr(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?Yr(r,n):void 0}}function Sf(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Vi(r){return _f(r)||Tf(r)||ms(r)||Sf()}function bs(r,n){if(!(r instanceof n))throw new TypeError("Cannot call a class as a function")}function Ef(r,n){if(typeof r!="object"||!r)return r;var t=r[Symbol.toPrimitive];if(t!==void 0){var e=t.call(r,n);if(typeof e!="object")return e;throw new TypeError("@@toPrimitive must return a primitive value.")}return(n==="string"?String:Number)(r)}function ys(r){var n=Ef(r,"string");return typeof n=="symbol"?n:n+""}function wf(r,n){for(var t=0;t<n.length;t++){var e=n[t];e.enumerable=e.enumerable||!1,e.configurable=!0,"value"in e&&(e.writable=!0),Object.defineProperty(r,ys(e.key),e)}}function xs(r,n,t){return n&&wf(r.prototype,n),Object.defineProperty(r,"prototype",{writable:!1}),r}function Yn(r){return Yn=Object.setPrototypeOf?Object.getPrototypeOf.bind():function(n){return n.__proto__||Object.getPrototypeOf(n)},Yn(r)}function _s(){try{var r=!Boolean.prototype.valueOf.call(Reflect.construct(Boolean,[],function(){}))}catch{}return(_s=function(){return!!r})()}function Af(r){if(r===void 0)throw new ReferenceError("this hasn't been initialised - super() hasn't been called");return r}function Rf(r,n){if(n&&(typeof n=="object"||typeof n=="function"))return n;if(n!==void 0)throw new TypeError("Derived constructors may only return object or undefined");return Af(r)}function Ts(r,n,t){return n=Yn(n),Rf(r,_s()?Reflect.construct(n,t||[],Yn(r).constructor):n.apply(r,t))}function Kr(r,n){return Kr=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(t,e){return t.__proto__=e,t},Kr(r,n)}function Ss(r,n){if(typeof n!="function"&&n!==null)throw new TypeError("Super expression must either be null or a function");r.prototype=Object.create(n&&n.prototype,{constructor:{value:r,writable:!0,configurable:!0}}),Object.defineProperty(r,"prototype",{writable:!1}),n&&Kr(r,n)}function Df(){var r=`#version 300 es
in vec2 a_position;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
  `;return r}var Zr=[-1,1,1,1,-1,-1,1,-1],Cf=new Float32Array(Zr),kf=(function(r){function n(t,e,a){var i;bs(this,n),i=Ts(this,n,[t,e,a]),i.verticesCount=Zr.length/2;var s=i.normalProgram.buffer;return t.bindBuffer(t.ARRAY_BUFFER,s),t.bufferData(t.ARRAY_BUFFER,Cf,t.STATIC_DRAW),t.bindBuffer(t.ARRAY_BUFFER,null),i}return Ss(n,r),xs(n,[{key:"getDefinition",value:function(){var e=this.getCustomLayerDefinition(),a=e.FRAGMENT_SHADER_SOURCE,i=e.CAMERA_UNIFORMS,s=e.DATA_UNIFORMS;return{UNIFORMS:[].concat(Vi(i),Vi(s)),FRAGMENT_SHADER_SOURCE:a,VERTEX_SHADER_SOURCE:Df(),VERTICES:4,METHOD:WebGL2RenderingContext.TRIANGLE_STRIP,ATTRIBUTES:[{name:"a_position",size:2,type:WebGL2RenderingContext.FLOAT}]}}},{key:"hasNothingToRender",value:function(){return!1}},{key:"setUniforms",value:function(e,a){this.setCameraUniforms(e,a)}},{key:"cacheData",value:function(){var e=this.normalProgram.gl;e.useProgram(this.normalProgram.program),this.cacheDataUniforms(this.normalProgram)}},{key:"render",value:function(e){this.bindProgram(this.normalProgram),this.renderProgram(e,this.normalProgram),this.unbindProgram(this.normalProgram)}},{key:"drawWebGL",value:function(e,a){var i=a.gl;i.drawArrays(e,0,Zr.length/2)}},{key:"bindProgram",value:function(e){var a=this,i=e.gl,s=e.buffer;i.bindBuffer(i.ARRAY_BUFFER,s);var o=0;this.ATTRIBUTES.forEach(function(l){return o+=a.bindAttribute(l,e,o)})}}])})(mt),Lf=0;function Pf(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:"webgl-layer-".concat(Lf++);return n.addCustomLayerProgram(e,r,function(a){return new t(a,null,n)}),function(){return n.removeCustomLayerProgram(e)}}function If(r,n,t){return(n=ys(n))in r?Object.defineProperty(r,n,{value:t,enumerable:!0,configurable:!0,writable:!0}):r[n]=t,r}function Ff(r){if(Array.isArray(r))return r}function Nf(r,n){var t=r==null?null:typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(t!=null){var e,a,i,s,o=[],l=!0,u=!1;try{if(i=(t=t.call(r)).next,n!==0)for(;!(l=(e=i.call(t)).done)&&(o.push(e.value),o.length!==n);l=!0);}catch(d){u=!0,a=d}finally{try{if(!l&&t.return!=null&&(s=t.return(),Object(s)!==s))return}finally{if(u)throw a}}return o}}function Gf(){throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function qi(r,n){return Ff(r)||Nf(r,n)||ms(r,n)||Gf()}function Xi(r,n){var t=Object.keys(r);if(Object.getOwnPropertySymbols){var e=Object.getOwnPropertySymbols(r);n&&(e=e.filter(function(a){return Object.getOwnPropertyDescriptor(r,a).enumerable})),t.push.apply(t,e)}return t}function Yi(r){for(var n=1;n<arguments.length;n++){var t=arguments[n]!=null?arguments[n]:{};n%2?Xi(Object(t),!0).forEach(function(e){If(r,e,t[e])}):Object.getOwnPropertyDescriptors?Object.defineProperties(r,Object.getOwnPropertyDescriptors(t)):Xi(Object(t)).forEach(function(e){Object.defineProperty(r,e,Object.getOwnPropertyDescriptor(t,e))})}return r}function zf(){return`#version 300 es
precision mediump float;

uniform vec4 u_color;

out vec4 fragColor;

void main() {
  // Premultiply alpha to match sigma's (ONE, ONE_MINUS_SRC_ALPHA) blend mode
  fragColor = vec4(u_color.rgb * u_color.a, u_color.a);
}
`}var Mf={color:"rgba(255, 255, 255, 0.5)"};function Wf(r){var n=Yi(Yi({},Mf),r||{}),t=n.color,e=Ct(t),a=qi(e,4),i=a[0],s=a[1],o=a[2],l=a[3],u=(function(d){function c(){return bs(this,c),Ts(this,c,arguments)}return Ss(c,d),xs(c,[{key:"getCustomLayerDefinition",value:function(){return{FRAGMENT_SHADER_SOURCE:zf(),DATA_UNIFORMS:[],CAMERA_UNIFORMS:["u_color"]}}},{key:"cacheDataUniforms",value:function(g){}},{key:"setCameraUniforms",value:function(g,v){var b=v.gl,m=v.uniformLocations;b.uniform4f(m.u_color,i/255,s/255,o/255,l/255)}}])})(kf);return u.setColor=function(d){var c=Ct(d),h=qi(c,4);i=h[0],s=h[1],o=h[2],l=h[3]},u}const Ki={0:"#1e56a0",1:"#0f766e",2:"#d97706",3:"#7c3aed",4:"#0284c7",5:"#be185d"},Zi={0:"#60a5fa",1:"#34d399",2:"#fbbf24",3:"#c4b5fd",4:"#38bdf8",5:"#fb7185"},$n={directed:"#3b82f6",undirected:"#8b5cf6"},Ir='Inter, "Noto Sans SC", "PingFang SC", system-ui, sans-serif',Bf=new Set(["prerequisite","causality","causal","depends_on","depends","supports","support","derives","extends","part_of","contains","precedes","leads_to","explains","example"]);function Of(r,n){return typeof n=="boolean"?n:r?Bf.has(r.toLowerCase()):!1}function Qi(r){return r.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;")}function Uf(r,n=18){const t=r.replace(/\s+/g," ").trim();return t.length<=n?t:`${t.slice(0,n-1)}…`}function zn(r,n){return r<=36?{tier:0,labelDensity:1.4,labelRenderedSizeThreshold:3}:n>=.85?{tier:1,labelDensity:.24,labelRenderedSizeThreshold:r>100?9:6}:n>=.48?{tier:2,labelDensity:.78,labelRenderedSizeThreshold:5.5}:{tier:3,labelDensity:2,labelRenderedSizeThreshold:2.5}}function jf(r){const n=r?.mastery;return n==="weak"||n==="forgotten"?"needs_review":n==="stable"||n==="strong"?"mastered":n==="new"||n==="learning"||n==="medium"?"learning":typeof r?.retrievability=="number"&&Number.isFinite(r.retrievability)?r.retrievability<.5?"needs_review":r.retrievability>=.8?"mastered":"learning":"unseen"}function Ji(r,n,t){switch(r){case"needs_review":return{borderColor:n?"#fbbf24":"#d97706",borderSize:.19,dotColor:n?"#fbbf24":"#d97706"};case"mastered":return{borderColor:n?"#34d399":"#16794c",borderSize:.14,dotColor:n?"#34d399":"#16794c"};case"learning":return{borderColor:t,borderSize:.08,dotColor:n?"#60a5fa":"#1e56a0"};default:return{borderColor:n?"#333845":"#d6dbe5",borderSize:.11,dotColor:n?"#6b7280":"#8b92a1"}}}const Hf=re.forwardRef(function({data:n,dark:t,domainFilter:e,edgeKindFilter:a="all",egoDepth:i=1,timelapseVisibleIds:s=null,timelapseHighlightId:o=null,query:l,selectedId:u,pathNodeIds:d,pathEdgeIds:c,onSelect:h,onCommunitiesChange:g,onConceptCommunityMapChange:v,onFallbackList:b},m){const f=re.useRef(null),x=re.useRef(null),y=re.useRef(null),p=re.useRef(null),[_,T]=re.useState(null),[w,E]=re.useState(null),D=re.useRef(h);D.current=h;const R=re.useRef(s);R.current=s;const G=t?Zi:Ki,C=t?"#15171c":"#f5f4f0",S=t?"#1b1d23":"#ffffff",F=t?"#f2f0ea":"#17181c",z=re.useRef(t);z.current=t;const P=re.useRef(F);P.current=F;const A=re.useMemo(()=>{const O=new Map;for(const J of n.concepts)O.set(J.id,J);return O},[n.concepts]),{graph:k,rawCommunities:N,minScore:M,maxScore:V,graphSpan:j}=re.useMemo(()=>{const O=new Te({type:"directed",multi:!1}),J=n.concepts,ae=n.links,le=n.domains,fe=new Map;le.forEach(H=>{fe.set(H.id,H.name)});const oe=z.current,te=oe?Zi:Ki,ie=oe?"#1b1d23":"#ffffff";J.forEach((H,se)=>{const de=jf(H.mastery),ee=Ji(de,oe,ie),De=!!(H.mastery?.mastery&&H.mastery.mastery!=="unseen")||typeof H.mastery?.retrievability=="number"&&Number.isFinite(H.mastery.retrievability)||!!(H.mastery?.review_count&&H.mastery.review_count>0),Ne=typeof H.mastery?.retrievability=="number"&&Number.isFinite(H.mastery.retrievability)?Math.round(Math.max(0,Math.min(1,H.mastery.retrievability))*100):null,We=De?Ne!=null?`${Bt(H.mastery?.mastery)} ${Ne}%`:Bt(H.mastery?.mastery):"已收录",he=[H.source_graph_title||(H.domain_id?fe.get(H.domain_id):void 0),We,`${H.mention_count??1} 次提及`].filter(Boolean);O.addNode(H.id,{x:0,y:0,score:1,rank:se,label:Uf(H.canonical_label,18),fullLabel:H.canonical_label,metaText:he.join(" · "),modularityClass:0,communityId:H.domain_id||"unassigned",domainId:H.domain_id||"unassigned",degree:0,mentions:H.mention_count??1,masteryTier:de,color:te[0],surfaceColor:ie,masteryDotColor:ee.dotColor,borderColor:ee.borderColor,borderSize:ee.borderSize})});const ye=new Set;for(const H of ae){if(!O.hasNode(H.from_concept)||!O.hasNode(H.to_concept)||H.from_concept===H.to_concept)continue;const se=`${H.from_concept}__${H.to_concept}`;if(ye.has(se))continue;ye.add(se);const de=Of(H.relation_type,H.directed==null?void 0:!!H.directed);O.addEdgeWithKey(H.id,H.from_concept,H.to_concept,{edgeKind:de?"directed":"undirected",relationType:H.relation_type||"related",label:to(H.relation_type||"related"),linkId:H.id})}const Z=uf(O,J.map(H=>({id:H.id,label:H.canonical_label,domainId:H.domain_id??null,sourceGraphId:H.source_graph_id??null,sourceGraphTitle:H.source_graph_title??null,mentions:H.mention_count??1})),le);O.forEachNode(H=>{const se=Z.nodeCommunityId[H]??"unassigned",de=Z.nodePaletteIdx[H]??0;O.setNodeAttribute(H,"communityId",se),O.setNodeAttribute(H,"modularityClass",de),O.setNodeAttribute(H,"color",te[de%6])});let q=1/0,B=-1/0;O.forEachNode((H,se)=>{const de=O.degree(H),ee=(de>0?3.5:0)+de*1.65+Math.log1p(Math.max(0,se.mentions))*1.4;O.setNodeAttribute(H,"degree",de),O.setNodeAttribute(H,"score",ee),ee<q&&(q=ee),ee>B&&(B=ee)}),Number.isFinite(q)||(q=0),(!Number.isFinite(B)||B<=q)&&(B=q+1),O.nodes().sort((H,se)=>{const de=O.getNodeAttributes(H),ee=O.getNodeAttributes(se);return(ee.degree>0?1:0)!=(de.degree>0?1:0)?ee.degree>0?1:-1:ee.score!==de.score?ee.score-de.score:ee.degree!==de.degree?ee.degree-de.degree:ee.mentions!==de.mentions?ee.mentions-de.mentions:H.localeCompare(se)}).forEach((H,se)=>{O.setNodeAttribute(H,"rank",se)});const ge=cf(O,Z.nodeCommunityId);return{graph:O,rawCommunities:Z.communities,minScore:q,maxScore:B,graphSpan:ge}},[n]),{communities:U,conceptCommunityMap:X}=re.useMemo(()=>{const O=N.map(le=>({id:le.id,label:le.label,color:G[le.paletteIdx%6],count:le.count,source:le.source,isIsolatedGroup:le.isIsolatedGroup})),J=new Map;for(const le of O)J.set(le.id,le);const ae={};return k.forEachNode((le,fe)=>{const oe=J.get(fe.communityId);oe&&(ae[le]={id:oe.id,label:oe.label,color:oe.color})}),{communities:O,conceptCommunityMap:ae}},[N,k,G]);return re.useEffect(()=>{g?.(U)},[U,g]),re.useEffect(()=>{v?.(X)},[X,v]),re.useEffect(()=>{const O=f.current;if(!O)return;E(null);const ae=document.createElement("canvas").getContext("2d");function le({attributes:he}){const pe=String(he.metaText||"").trim();if(!pe)return null;const Se=P.current,He=typeof he.masteryDotColor=="string"&&he.masteryDotColor?he.masteryDotColor:Se,$e=11;let nt=pe.length*10+22;return ae&&(ae.font=`${$e}px ${Ir}`,nt=Math.ceil(ae.measureText(pe).width)+22),{type:"svg",svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${nt}" height="19">
            <circle cx="6" cy="9.5" r="3" fill="${Qi(He)}" />
            <text x="14" y="13" font-family='${Ir}' font-size="${$e}" fill="${Se}" opacity="0.82">${Qi(pe)}</text>
          </svg>`}}const fe=k.order>80?.78:k.order>30?.94:1.15,oe=j*.0085*fe,te=j*.025*fe,ie=j*.0022*fe,ye=j*.0046*fe,Z=()=>new Vh(k,O,{customNodeState:{status:"normal"},customEdgeState:{status:"normal"},customGraphState:{hasActiveSubgraph:!1,isDark:z.current},primitives:{depthLayers:["edges","nodes","overlay","activeEdges","activeNodes","focusedNodes"],nodes:{shapes:[hf()],variables:{borderColor:{type:"color",default:"#ffffff"},borderSize:{type:"number",default:.11},surfaceColor:{type:"color",default:"#ffffff"}},layers:[Do(),xf({borders:[{size:{attribute:"borderSize",default:.11},color:{attribute:"borderColor",default:"#ffffff"},mode:"relative"},{size:.07,color:{attribute:"surfaceColor",default:"#ffffff"},mode:"relative"},{size:0,fill:!0,color:{attribute:"color"}}]})],labelAttachments:{conceptMeta:le}},edges:{paths:[Co(),ff(),ko()],extremities:[gf({lengthRatio:6,widthRatio:4})],layers:[Kt()]}},styles:{stage:{background:"transparent"},nodes:[Oa.nodes,{color:{attribute:"color"},labelFont:Ir,labelSize:12,labelColor:"#17181c",backdropColor:"#ffffff",backdropBorderColor:"#ded5c4",backdropBorderWidth:1,backdropCornerRadius:10,backdropShadowColor:"rgba(42, 32, 18, 0.12)",backdropLabelPadding:10,labelBackgroundColor:"#ffffffcc",labelBackgroundPadding:3,size:{attribute:"score",min:oe,max:te,minValue:M,maxValue:V}},{when:(he,pe,{isDark:Se})=>!!Se,then:{labelColor:"#f2f0ea",backdropColor:"#1b1d23",backdropBorderColor:"#3b352c",backdropShadowColor:"rgba(0, 0, 0, 0.42)",labelBackgroundColor:"#1b1d23cc"}},{matchState:"status",cases:{normal:{depth:"nodes"},active:{depth:"activeNodes"}}},{when:(he,{status:pe},{hasActiveSubgraph:Se})=>!!Se&&pe==="active",then:{labelVisibility:"visible"}},{when:(he,{isHovered:pe,isHighlighted:Se})=>pe||Se,then:{depth:"focusedNodes",labelVisibility:"visible",labelAttachment:"conceptMeta",backdropVisibility:"visible"}},{when:(he,{status:pe},{hasActiveSubgraph:Se})=>Se&&pe==="normal",then:{labelVisibility:"hidden"}}],edges:[Oa.edges,{depth:"edges",path:"straight",parallelPath:"curved",selfLoopPath:"loop",opacity:.3,size:ie,color:{attribute:"edgeKind",dict:$n}},{when:(he,pe,{isDark:Se})=>!!Se,then:{opacity:.36}},{matchData:"edgeKind",cases:{directed:{head:"arrow"}}},{matchState:"status",cases:{direct:{depth:"activeEdges",opacity:1,size:ye},indirect:{depth:"activeEdges",opacity:.5,size:ye*.85},path:{depth:"activeEdges",opacity:1,size:ye*1.35,color:"#1d4ed8"}}},{when:(he,{status:pe},{isDark:Se})=>pe==="path"&&!!Se,then:{color:"#60a5fa"}}]},settings:{itemSizesReference:"positions",renderLabels:!0,renderEdgeLabels:k.size<=60,labelDensity:zn(k.order,1).labelDensity,labelGridCellSize:112,labelRenderedSizeThreshold:zn(k.order,1).labelRenderedSizeThreshold,stagePadding:68,minCameraRatio:.05,maxCameraRatio:4.5,allowInvalidContainer:!0}});let q;try{q=Z()}catch(he){E(he instanceof Error?he.message:"WebGL 星图渲染初始化失败");return}const B=z.current?"#15171c":"#f5f4f0",ve=Wf({color:`${B}00`});Pf("overlay",q,ve),y.current=q,p.current=ve;let ge=zn(k.order,q.getCamera().getState().ratio).tier;const H=()=>{const he=q.getCamera().getState().ratio,pe=zn(k.order,he);pe.tier!==ge&&(ge=pe.tier,q.setSettings({labelDensity:pe.labelDensity,labelRenderedSizeThreshold:pe.labelRenderedSizeThreshold}))},se=()=>{const he=x.current;if(!he)return;const pe=q.getCamera().getState().ratio,Se=R.current,He=new Map;k.forEachNode((we,Be)=>{if(Se&&!Se.has(we))return;const Ce=q.getNodeDisplayData(we);if(!Ce)return;const bt=He.get(Be.communityId)??[];bt.push({x:Ce.x,y:Ce.y}),He.set(Be.communityId,bt)});const $e=he.querySelectorAll("[data-cluster-wm]"),nt=[];$e.forEach(we=>{const Be=we.dataset.clusterWm||"",Ce=He.get(Be);if(!Ce||Ce.length<4||pe<.42){we.style.opacity="0";return}const bt=Ce.map(W=>W.x).sort((W,ne)=>W-ne),ke=Ce.map(W=>W.y).sort((W,ne)=>W-ne),Pt=bt[Math.floor(bt.length/2)],Ae=ke[Math.min(ke.length-1,Math.floor(ke.length*.88))],It=q.graphToViewport({x:Pt,y:Ae}),yt=Math.round(It.x),xt=Math.round(It.y-26),Jt=Math.max(48,Math.ceil((we.offsetWidth||100)/2)+8),Ze=Math.max(24,(we.offsetHeight||22)+8),_t={x1:yt-Jt,y1:xt-Ze,x2:yt+Jt,y2:xt};if(nt.some(W=>!(_t.x2<W.x1||_t.x1>W.x2||_t.y2<W.y1||_t.y1>W.y2))){we.style.opacity="0";return}nt.push(_t),we.style.transform=`translate3d(${yt}px, ${xt}px, 0) translate(-50%, -100%)`,we.style.opacity=pe<.6?"0.48":"0.84"})},de=({node:he})=>{const pe=A.get(he)??null;D.current(pe)},ee=()=>{D.current(null)},De=({node:he})=>{T(he),O.style.cursor="pointer"},Ne=()=>{T(null),O.style.cursor="grab"},We=he=>{he.preventDefault(),E("浏览器 WebGL 上下文已暂停")};q.on("clickNode",de),q.on("clickStage",ee),q.on("enterNode",De),q.on("leaveNode",Ne),q.on("afterRender",se),q.getCamera().on("updated",H),H(),se();const ze=O.querySelectorAll("canvas");return ze.forEach(he=>he.addEventListener("webglcontextlost",We)),()=>{ze.forEach(he=>he.removeEventListener("webglcontextlost",We)),q.kill(),y.current=null,p.current=null}},[k,M,V,j,A]),re.useEffect(()=>{k.forEachNode((J,ae)=>{const le=Ji(ae.masteryTier,t,S),fe=G[ae.modularityClass%6];ae.color!==fe&&k.setNodeAttribute(J,"color",fe),ae.surfaceColor!==S&&k.setNodeAttribute(J,"surfaceColor",S),ae.borderColor!==le.borderColor&&k.setNodeAttribute(J,"borderColor",le.borderColor),ae.borderSize!==le.borderSize&&k.setNodeAttribute(J,"borderSize",le.borderSize),ae.masteryDotColor!==le.dotColor&&k.setNodeAttribute(J,"masteryDotColor",le.dotColor)});const O=y.current;O&&(O.setGraphState({isDark:t}),O.refresh({skipIndexation:!0}))},[k,t,G,S]),re.useEffect(()=>{const O=y.current,J=p.current;if(!O||!J)return;const ae=l.trim().toLowerCase(),le=d.length>0,fe=new Set(d),oe=new Set(c),te=_||u,ie=e!=="all",ye=a!=="all",Z=!!ae,q=s!==null,B=!!(te||le||ie||ye||Z||q);if(q&&s)k.forEachNode(ve=>{const ge=s.has(ve);O.setNodeState(ve,{status:ge?"active":"normal",isHighlighted:!!(o&&ve===o&&ge)})}),k.forEachEdge((ve,ge,H,se)=>{const ee=(!ye||ge.edgeKind===a)&&s.has(H)&&s.has(se);O.setEdgeState(ve,{status:ee?"direct":"normal"})});else if(le)k.forEachNode(ve=>{const ge=fe.has(ve);O.setNodeState(ve,{status:ge?"active":"normal",isHighlighted:ge})}),k.forEachEdge((ve,ge,H,se)=>{const de=oe.has(ge.linkId)||fe.has(H)&&fe.has(se);O.setEdgeState(ve,{status:de?"path":"normal"})});else if(te&&k.hasNode(te)){const ve=new Set(k.neighbors(te)),ge=new Set([te,...ve]);if(i===2)for(const H of ve)for(const se of k.neighbors(H))ge.add(se);k.forEachNode(H=>{const se=ge.has(H);O.setNodeState(H,{status:se?"active":"normal",isHighlighted:H===u})}),k.forEachEdge((H,se,de,ee)=>{if(ye&&se.edgeKind!==a){O.setEdgeState(H,{status:"normal"});return}let De="normal";de===te||ee===te?De="direct":ge.has(de)&&ge.has(ee)&&(De="indirect"),O.setEdgeState(H,{status:De})})}else if(ie||Z||ye){const ve=new Set,ge=new Set;ye&&k.forEachEdge((H,se,de,ee)=>{se.edgeKind===a&&(ge.add(de),ge.add(ee))}),k.forEachNode((H,se)=>{const de=!ie||se.communityId===e||se.domainId===e,ee=!Z||(se.fullLabel||se.label).toLowerCase().includes(ae),De=!ye||ge.has(H),Ne=de&&ee&&De;Ne&&ve.add(H),O.setNodeState(H,{status:Ne?"active":"normal",isHighlighted:Z&&Ne})}),k.forEachEdge((H,se,de,ee)=>{const Ne=(!ye||se.edgeKind===a)&&ve.has(de)&&ve.has(ee);O.setEdgeState(H,{status:Ne?ye?"direct":"indirect":"normal"})})}else k.forEachNode(ve=>{O.setNodeState(ve,{status:"normal",isHighlighted:!1})}),k.forEachEdge(ve=>{O.setEdgeState(ve,{status:"normal"})});J.setColor(B?`${C}cc`:`${C}00`),O.setGraphState({hasActiveSubgraph:B})},[k,_,u,e,a,i,s,o,l,d,c,C]),re.useImperativeHandle(m,()=>({zoomIn:()=>{y.current?.getCamera().zoomIn({duration:Sn(240),factor:1.5})},zoomOut:()=>{y.current?.getCamera().zoomOut({duration:Sn(240),factor:1.5})},fit:()=>{y.current?.getCamera().reset({duration:Sn(320)})},focus:O=>{const J=y.current;if(!J)return;const ae=J.getNodeDisplayData(O);ae&&J.getCamera().animate({x:ae.x,y:ae.y,ratio:.36},{duration:Sn(420)})}}),[]),w?L.jsxs("div",{className:"h-full w-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-[var(--bg-app)]",children:[L.jsx("p",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"当前环境暂不支持 WebGL 星图渲染"}),L.jsx("p",{className:"text-xs text-[var(--ink-muted)] max-w-sm",children:w}),b?L.jsx("button",{type:"button",onClick:b,className:"px-4 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity",children:"切换至列表视图"}):null]}):L.jsxs("div",{className:"w-full h-full relative overflow-hidden",children:[L.jsx("div",{ref:f,"aria-label":"概念星图 WebGL 画布","data-sigma-canvas":"true",className:"w-full h-full relative select-none cursor-grab active:cursor-grabbing",style:{backgroundColor:C}}),L.jsx("div",{ref:x,"aria-hidden":"true",className:"pointer-events-none absolute inset-0 overflow-hidden",children:U.filter(O=>!O.isIsolatedGroup&&!O.id.startsWith("louvain-micro-")&&O.count>=4).slice(0,7).map(O=>L.jsxs("span",{"data-cluster-wm":O.id,className:"reader-serif pointer-events-none select-none absolute left-0 top-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs tracking-widest whitespace-nowrap transition-opacity duration-200",style:{opacity:0,backgroundColor:t?"rgba(27, 29, 35, 0.72)":"rgba(245, 244, 240, 0.78)",color:t?"#d8cfc0":"#564c40",border:`1px solid ${O.color}38`},children:[L.jsx("i",{className:"h-1.5 w-1.5 rotate-45 shrink-0",style:{backgroundColor:O.color}}),L.jsx("span",{children:O.label})]},O.id))})]})});function eo(r){const n=r?.mastery,t=typeof r?.review_count=="number"?r.review_count:0,e=r?.retrievability,a=typeof e=="number"&&Number.isFinite(e)?Math.round(Math.max(0,Math.min(1,e))*100):null;if(!(!!n&&n!=="unseen"||a!=null||t>0))return{reviewed:!1,badgeLabel:"已收录",badgeVariant:"neutral",retrievabilityPct:null,stageSteps:0,reviewCount:0,toneColor:"var(--ink-muted)",hintText:"已收录入个人概念图谱，可结合原文持续追问梳理"};if(n==="forgotten"||n==="weak")return{reviewed:!0,badgeLabel:Bt(n),badgeVariant:n==="forgotten"?"danger":"warning",retrievabilityPct:a,stageSteps:1,reviewCount:t,toneColor:"var(--warn)",hintText:"可结合原文证据重新梳理核心脉络"};if(n==="stable"||n==="strong")return{reviewed:!0,badgeLabel:Bt(n),badgeVariant:"success",retrievabilityPct:a,stageSteps:n==="strong"?4:3,reviewCount:t,toneColor:"var(--ok)",hintText:n==="strong"?"已与多篇资料建立稳固关联":"理解结构较为稳固"};if(n==="new"||n==="learning"||n==="medium")return{reviewed:!0,badgeLabel:Bt(n),badgeVariant:"brand",retrievabilityPct:a,stageSteps:n==="medium"?2:1,reviewCount:t,toneColor:"var(--accent)",hintText:"正在形成跨文档联结，可在工作台继续深挖"};const s=a==null?1:a>=85?4:a>=70?3:a>=45?2:1,o=a==null?"brand":a>=70?"success":a>=45?"brand":"warning",l=a==null?"var(--accent)":a>=70?"var(--ok)":a>=45?"var(--accent)":"var(--warn)";return{reviewed:!0,badgeLabel:n?Bt(n):a!=null&&a<50?"待深挖":"已联结",badgeVariant:o,retrievabilityPct:a,stageSteps:s,reviewCount:t,toneColor:l,hintText:a!=null&&a<50?"可结合原文证据继续深化理解":"已与资料库建立联结，可持续深挖"}}function lg(){const[r,n]=Es(),{data:t,isLoading:e,isError:a,error:i,refetch:s,isFetching:o}=ws(),{data:l=[]}=As(!1),u=or(W=>W.resolvedTheme),d=or(W=>W.setImportOpen),c=or(W=>W.pushToast),h=r.get("concept"),{data:g,isLoading:v}=Rs(h),b=re.useRef(null),[m,f]=re.useState("all"),[x,y]=re.useState(!1),[p,_]=re.useState("all"),[T,w]=re.useState(1),[E,D]=re.useState(!1),[R,G]=re.useState(!1),[C,S]=re.useState(0),[F,z]=re.useState(1),[P,A]=re.useState(!0),[k,N]=re.useState(""),[M,V]=re.useState("canvas"),[j,U]=re.useState(!0),[X,O]=re.useState([]),[J,ae]=re.useState({}),[le,fe]=re.useState(!1),[oe,te]=re.useState(""),[ie,ye]=re.useState(""),[Z,q]=re.useState(!1),[B,ve]=re.useState(""),[ge,H]=re.useState(null),[se,de]=re.useState(!1),ee=t?.concepts??[],De=t?.links??[],Ne=t?.domains??[],We=re.useMemo(()=>{const W=new Set(ee.map(xe=>xe.id)),ne=new Set;for(const xe of De)xe.from_concept!==xe.to_concept&&W.has(xe.from_concept)&&W.has(xe.to_concept)&&(ne.add(xe.from_concept),ne.add(xe.to_concept));return ne},[ee,De]),ze=We.size,he=Math.max(0,ee.length-ze),pe=x&&ze>0&&he>0,Se=pe?ze:ee.length,He=re.useMemo(()=>t?pe?{...t,concepts:t.concepts.filter(W=>We.has(W.id))}:t:null,[t,pe,We]),$e=re.useMemo(()=>ee.map(W=>({value:W.id,label:W.canonical_label})),[ee]),nt=re.useMemo(()=>{const W=new Map;for(const ne of Ne)W.set(ne.id,ne.name);return W},[Ne]),we=re.useMemo(()=>[...ee].sort((W,ne)=>{const xe=W.created_at||"",ct=ne.created_at||"";return xe&&ct&&xe!==ct?xe.localeCompare(ct):(ne.mention_count??0)-(W.mention_count??0)}),[ee]),Be=re.useMemo(()=>we.map(W=>W.id),[we]);re.useEffect(()=>{if(!R||!E||Be.length===0)return;const W=Math.max(1,Math.ceil(Be.length/40)),ne=Math.round(190/F),xe=window.setInterval(()=>{S(ct=>ct>=Be.length?(G(!1),Be.length):Math.min(Be.length,ct+W))},ne);return()=>window.clearInterval(xe)},[R,E,Be.length,F]);const Ce=we.length>0?Math.min(we.length,Math.max(1,C)):0,bt=re.useMemo(()=>!E||Ce===0?null:new Set(Be.slice(0,Ce)),[E,Be,Ce]),ke=re.useMemo(()=>!E||Ce===0?null:we[Ce-1]??null,[E,we,Ce]);re.useEffect(()=>{!E||!P||!ke||b.current?.focus(ke.id)},[E,P,ke]);const Pt=re.useMemo(()=>{if(!ke)return null;const W=J[ke.id];if(W)return W;if(ke.domain_id){const ne=nt.get(ke.domain_id);if(ne)return{label:ne,color:"var(--accent)"}}return null},[ke,J,nt]),Ae=re.useMemo(()=>ee.find(W=>W.id===h)??null,[ee,h]),It=re.useMemo(()=>{if(!Ae)return null;const W=J[Ae.id];if(W)return W;if(Ae.domain_id){const ne=nt.get(Ae.domain_id);if(ne)return{label:ne,color:"var(--accent)"}}return null},[Ae,J,nt]),yt=re.useMemo(()=>{if(!Ae)return null;const W=g?.concept?.mastery??Ae.mastery;return eo(W)},[Ae,g]),xt=re.useMemo(()=>{const W=k.trim().toLowerCase();return ee.filter(ne=>{if(pe&&!We.has(ne.id))return!1;if(m!=="all"){if(m.startsWith("louvain-")||m.startsWith("isolated-")){const xe=J[ne.id];if(!xe||xe.id!==m)return!1}else if((ne.domain_id||"unassigned")!==m)return!1}return W?ne.canonical_label.toLowerCase().includes(W)||(ne.summary||ne.description||"").toLowerCase().includes(W):!0})},[ee,J,We,m,pe,k]),Jt=re.useMemo(()=>{const W=k.trim().toLowerCase();return W?ee.filter(ne=>ne.canonical_label.toLowerCase().includes(W)).slice(0,6):[]},[ee,k]),Ze=re.useCallback(W=>{const ne=new URLSearchParams(r);W?ne.set("concept",W.id):ne.delete("concept"),n(ne,{replace:!0}),W&&b.current?.focus(W.id)},[r,n]);re.useEffect(()=>{if(!Ae||le)return;const W=ne=>{if(ne.key!=="Escape"||ne.defaultPrevented)return;const xe=ne.target;xe&&(xe.tagName==="INPUT"||xe.tagName==="TEXTAREA"||xe.isContentEditable)||Ze(null)};return window.addEventListener("keydown",W),()=>window.removeEventListener("keydown",W)},[Ae,le,Ze]);const _t=async()=>{if(!oe||!ie||oe===ie){ve("请选择两个不同的起点和终点概念。");return}q(!0),ve("");try{const W=await Aa.conceptPath(oe,ie);H({labels:W.path.map(ne=>ne.canonical_label),nodeIds:W.path.map(ne=>ne.id),edgeIds:W.relations.map(ne=>ne.id),explanation:W.explanation||""})}catch(W){H(null),ve(ur(W,"这两个概念之间暂未找到连通路径。"))}finally{q(!1)}},_a=async()=>{de(!0);try{await Aa.galaxyDomainRefresh(),await s(),c({kind:"success",title:"已提交领域聚类刷新"})}catch(W){c({kind:"error",title:"领域刷新失败",description:ur(W)})}finally{de(!1)}};return L.jsx(Us,{children:L.jsxs("div",{className:"flex flex-col h-full min-h-0 overflow-hidden bg-[var(--bg-app)]",children:[L.jsx(Ds,{title:"概念星图",subtitle:ee.length>0?pe?`已聚焦 ${ze} 关联概念 · ${De.length} 连线（已折叠 ${he} 待连线）`:`${ee.length} 概念 · ${De.length} 连线`:void 0,center:ee.length>0?L.jsx(Da,{value:M,onValueChange:V,ariaLabel:"切换星图画布或列表视图",items:[{value:"canvas",label:"星图",icon:L.jsx(sr,{className:"h-3.5 w-3.5"})},{value:"list",label:"列表",icon:L.jsx(js,{className:"h-3.5 w-3.5"})}]}):void 0,actions:ee.length>0?L.jsxs(L.Fragment,{children:[ze>0&&he>0?L.jsxs(rt,{size:"sm",variant:pe?"secondary":"ghost",onClick:()=>{y(W=>{const ne=!W;return ne&&m.startsWith("isolated-")&&f("all"),ne})},children:[L.jsx(sr,{className:"h-3.5 w-3.5"}),pe?`显示待连线 (+${he})`:"仅看关联网络"]}):null,L.jsxs(Ws,{open:le,onOpenChange:fe,children:[L.jsx(Bs,{asChild:!0,children:L.jsxs(rt,{size:"sm",variant:le||ge?"secondary":"ghost",disabled:ee.length<2,children:[L.jsx(qs,{className:"h-3.5 w-3.5"}),"路径探索"]})}),L.jsxs(Os,{align:"end",side:"bottom",sideOffset:8,className:"w-80 space-y-2.5",style:{maxWidth:"calc(100vw - 2rem)"},children:[L.jsxs("div",{className:"flex items-center justify-between",children:[L.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"概念最短路径探索"}),L.jsx("button",{type:"button","aria-label":"关闭路径探索",onClick:()=>fe(!1),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:L.jsx(en,{className:"h-3.5 w-3.5"})})]}),L.jsxs("div",{className:"grid grid-cols-1 gap-2",children:[L.jsx(Ra,{ariaLabel:"起点概念",value:ee.some(W=>W.id===oe)?oe:"",onValueChange:te,options:$e,placeholder:"选择起点概念…"}),L.jsx(Ra,{ariaLabel:"终点概念",value:ee.some(W=>W.id===ie)?ie:"",onValueChange:ye,options:$e,placeholder:"选择终点概念…"})]}),L.jsxs("div",{className:"flex items-center gap-2",children:[L.jsxs(rt,{size:"sm",variant:"primary",disabled:Z,onClick:()=>{_t()},children:[Z?L.jsx(lr,{className:"h-3 w-3 animate-spin"}):null,"查找路径"]}),ge?L.jsx(rt,{size:"sm",variant:"ghost",onClick:()=>{H(null),ve("")},children:"清除高亮"}):null]}),B?L.jsx("p",{className:"text-xs text-[var(--danger)]",children:B}):null,ge?L.jsxs("div",{className:"rounded-xl bg-[var(--accent-soft)] p-2.5 text-xs text-[var(--ink-secondary)]",children:[L.jsx("p",{className:"font-medium text-[var(--accent)]",children:ge.labels.join(" → ")}),ge.explanation?L.jsx("p",{className:"mt-1 text-xs leading-relaxed",children:ge.explanation}):null]}):null]})]}),M==="canvas"?L.jsxs(rt,{size:"sm",variant:E?"secondary":"ghost",disabled:ee.length<2,onClick:()=>{E?(D(!1),G(!1)):(Ze(null),H(null),S(1),D(!0),G(!0))},children:[R?L.jsx(Ca,{className:"h-3.5 w-3.5"}):L.jsx(ka,{className:"h-3.5 w-3.5"}),"生长回放"]}):null]}):void 0}),L.jsxs("div",{className:"flex-1 min-h-0 flex overflow-hidden",children:[L.jsxs("div",{className:"flex-1 min-w-0 h-full relative overflow-hidden",children:[e?L.jsxs("div",{className:"h-full flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]",children:[L.jsx(lr,{className:"h-4 w-4 animate-spin"}),"正在构建 WebGL 概念星图…"]}):a?L.jsx(Ta,{icon:L.jsx(Cs,{className:"h-5 w-5 text-[var(--danger)]"}),title:"星图读取失败",description:ur(i),action:L.jsx(rt,{size:"sm",onClick:()=>{s()},children:"重试"})}):ee.length===0?L.jsx("div",{className:"h-full flex items-center justify-center p-6",children:L.jsx(Ta,{illustration:L.jsx(Ms,{}),title:l.length>0?"概念星图尚未点亮":"还没有全局概念",description:l.length>0?`资料库已有 ${l.length} 份资料，尚未提取跨文档概念脉络。打开任意资料并点击顶栏「提取线索」，即可将核心概念与跨文档关联汇聚到星图中。`:"导入资料并生成知识脉络后，跨文档的概念网络会自动在这里汇聚成概念星图。",action:L.jsxs("div",{className:"flex flex-col items-center gap-3.5 max-w-lg",children:[l.length>0?L.jsx("div",{className:"flex flex-wrap items-center justify-center gap-1.5",children:l.slice(0,5).map(W=>{const ne=ks(W);return L.jsxs(Tt,{to:`/sources/${encodeURIComponent(W.id)}`,className:"inline-flex items-center gap-1.5 max-w-48 h-7 px-2.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--accent)] text-xs text-[var(--ink-primary)] transition-colors",children:[L.jsx(tn,{className:"h-3 w-3 text-[var(--accent)] shrink-0"}),L.jsx("span",{className:"truncate",children:ne.displayTitle})]},W.id)})}):null,L.jsxs("div",{className:"flex flex-wrap items-center justify-center gap-2",children:[l.length>0?L.jsxs(Tt,{to:`/sources/${encodeURIComponent(l[0].id)}`,className:"inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity",children:[L.jsx(tn,{className:"h-3.5 w-3.5"}),"打开资料并提取线索"]}):L.jsxs(rt,{variant:"primary",size:"sm",onClick:()=>d(!0),children:[L.jsx(Sa,{className:"h-3.5 w-3.5"}),"导入资料"]}),L.jsxs(Tt,{to:"/sources",className:"inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:["前往资料库",l.length>0?` (${l.length})`:""]}),L.jsx(Tt,{to:"/knowledge",className:"inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:"前往线索白板"})]})]})})}):M==="list"?L.jsxs("div",{className:"h-full overflow-y-auto py-6 px-4 sm:px-8 max-w-4xl mx-auto space-y-3",children:[L.jsxs("div",{className:"v2-paper-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5",children:[L.jsxs("label",{className:"relative flex-1 min-w-48",children:[L.jsx(Ea,{className:"h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"}),L.jsx("input",{value:k,onChange:W=>N(W.target.value),placeholder:"筛选列表中的概念或摘要…","aria-label":"筛选星图概念列表",className:"w-full h-8 pl-8 pr-7 rounded-full bg-[var(--bg-app)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"}),k?L.jsx("button",{type:"button","aria-label":"清空搜索",onClick:()=>N(""),className:"absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",children:L.jsx(en,{className:"h-3 w-3"})}):null]}),L.jsxs("div",{className:"flex flex-wrap items-center gap-1.5",children:[X.length>0?L.jsxs(L.Fragment,{children:[L.jsxs("button",{type:"button",onClick:()=>f("all"),className:Ve("px-2.5 py-1 rounded-full text-xs border transition-colors",m==="all"?"border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:["全部 ",ee.length]}),X.slice(0,6).map(W=>{const ne=m===W.id;return L.jsxs("button",{type:"button",onClick:()=>f(ne?"all":W.id),className:Ve("inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs border transition-colors max-w-36",ne?"border-[var(--ink-primary)] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[L.jsx("i",{className:"h-2 w-2 rounded-full shrink-0",style:{backgroundColor:W.color}}),L.jsx("span",{className:"truncate",children:W.label})]},W.id)})]}):null,L.jsxs("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums pl-1",children:["共 ",xt.length," 项"]})]})]}),L.jsx("div",{className:"v2-paper-card rounded-2xl divide-y divide-[var(--border-default)] overflow-hidden",children:xt.length===0?L.jsx("div",{className:"px-5 py-10 text-center text-xs text-[var(--ink-muted)]",children:"没有匹配当前筛选条件的概念，可清空搜索或切回「全部」。"}):xt.map(W=>{const ne=W.id===h,xe=eo(W.mastery);return L.jsxs("button",{type:"button",onClick:()=>Ze(W),className:Ve("w-full text-left px-5 py-3 flex items-center justify-between gap-3 transition-colors",ne?"bg-[var(--accent-soft)]":"hover:bg-[var(--bg-subtle)]"),children:[L.jsxs("div",{className:"min-w-0",children:[L.jsx("p",{className:"text-sm font-medium text-[var(--ink-primary)] truncate",children:W.canonical_label}),W.summary||W.description?L.jsx("p",{className:"mt-0.5 text-xs text-[var(--ink-secondary)] line-clamp-1",children:W.summary||W.description}):null]}),L.jsxs("div",{className:"flex items-center gap-2 shrink-0",children:[L.jsx(nn,{variant:xe.badgeVariant,children:xe.retrievabilityPct!=null?`${xe.badgeLabel} ${xe.retrievabilityPct}%`:xe.badgeLabel}),L.jsxs("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums",children:[W.mention_count??0," 次提及"]})]})]},W.id)})})]}):L.jsx(Hf,{ref:b,data:He,dark:u==="dark",domainFilter:m,edgeKindFilter:p,egoDepth:T,timelapseVisibleIds:bt,timelapseHighlightId:E?ke?.id??null:null,query:k,selectedId:h,pathNodeIds:ge?.nodeIds??[],pathEdgeIds:ge?.edgeIds??[],onSelect:Ze,onCommunitiesChange:O,onConceptCommunityMapChange:ae,onFallbackList:()=>V("list")}),ee.length>0&&M==="canvas"?L.jsxs("aside",{"aria-label":"星图图例与搜索",className:"absolute top-3.5 right-3.5 z-10 w-64 sm:w-72 v2-glass-bar rounded-2xl text-[var(--ink-primary)] overflow-hidden",style:{maxWidth:"calc(100vw - 1.75rem)"},children:[L.jsxs("div",{className:"px-3.5 py-2.5 flex items-center justify-between border-b border-[var(--border-default)]",children:[L.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"星图概览"}),L.jsxs("div",{className:"flex items-center gap-0.5",children:[L.jsx(Qe,{label:"刷新领域聚类",side:"bottom",children:L.jsx("button",{type:"button","aria-label":"刷新领域聚类",disabled:se,onClick:()=>{_a()},className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:L.jsx(tn,{className:Ve("h-3.5 w-3.5",se&&"animate-spin")})})}),L.jsx(Qe,{label:"重新加载",side:"bottom",children:L.jsx("button",{type:"button","aria-label":"重新加载星图",disabled:o,onClick:()=>{s()},className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:L.jsx(Ls,{className:Ve("h-3.5 w-3.5",o&&"animate-spin")})})}),L.jsx(Qe,{label:j?"折叠图例":"展开图例",side:"bottom",children:L.jsx("button",{type:"button","aria-label":j?"折叠图例":"展开图例",onClick:()=>U(W=>!W),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:j?L.jsx(Ps,{className:"h-3.5 w-3.5"}):L.jsx(Is,{className:"h-3.5 w-3.5"})})})]})]}),j?L.jsxs("div",{className:"p-3.5 space-y-3 text-xs",children:[L.jsxs("div",{className:"space-y-1",children:[L.jsxs("p",{className:"text-xs leading-relaxed text-[var(--ink-secondary)] tabular-nums",children:["共 ",L.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:Se})," 颗概念星辰、"," ",L.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:De.length})," 条脉络连线与"," ",L.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:X.length})," 片星域。"]}),he>0&&ze>0?L.jsxs("div",{className:"flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)] tabular-nums",children:[L.jsxs("span",{children:["关联网络 ",ze," · 待连线 ",he]}),L.jsx("button",{type:"button",onClick:()=>{y(W=>{const ne=!W;return ne&&m.startsWith("isolated-")&&f("all"),ne})},className:"text-[var(--accent)] hover:underline shrink-0",children:pe?"展开全部":"仅看关联"})]}):null]}),L.jsxs("div",{className:"pt-2.5 border-t border-[var(--border-default)] space-y-2",children:[L.jsx("p",{className:"text-xs font-medium text-[var(--ink-muted)]",children:"星域与状态图例"}),L.jsxs("div",{className:"flex items-start gap-2",children:[L.jsx("span",{"aria-hidden":"true",className:"mt-1 inline-block h-3 w-3 rotate-45 border-2 border-[var(--ink-primary)] bg-transparent shrink-0"}),L.jsxs("div",{className:"leading-snug space-y-1",children:[L.jsx("p",{className:"font-medium text-[var(--ink-primary)]",children:"知识概念节点"}),L.jsx("p",{className:"text-xs text-[var(--ink-muted)]",children:"矿石色：领域 / 社区 · 大小：关联与提及"}),L.jsxs("div",{className:"flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-xs text-[var(--ink-secondary)]",children:[L.jsxs("span",{className:"inline-flex items-center gap-1",children:[L.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border-2 border-[var(--warn)] inline-block"}),"待深挖"]}),L.jsxs("span",{className:"inline-flex items-center gap-1",children:[L.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border-2 border-[var(--ok)] inline-block"}),"已稳固"]}),L.jsxs("span",{className:"inline-flex items-center gap-1",children:[L.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border border-[var(--border-strong)] inline-block"}),"仅收录"]})]})]})]}),X.length>0?L.jsxs("div",{className:"flex flex-wrap gap-1 pt-0.5 max-h-24 overflow-y-auto",children:[L.jsxs("button",{type:"button",onClick:()=>f("all"),className:Ve("px-2 py-0.5 rounded-full text-xs border transition-colors",m==="all"?"border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:["全部 ",Se]}),X.slice(0,10).map(W=>{const ne=m===W.id;return L.jsxs("button",{type:"button",onClick:()=>f(ne?"all":W.id),className:Ve("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors max-w-36",ne?"border-[var(--ink-primary)] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[L.jsx("i",{className:"h-2 w-2 rounded-full shrink-0",style:{backgroundColor:W.color}}),L.jsx("span",{className:"truncate",children:W.label}),L.jsx("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums",children:W.count})]},W.id)})]}):null]}),L.jsxs("div",{className:"pt-2.5 border-t border-[var(--border-default)] space-y-1.5",children:[L.jsxs("div",{className:"flex items-center justify-between",children:[L.jsx("p",{className:"text-xs font-medium text-[var(--ink-muted)]",children:"关系边筛选"}),p!=="all"?L.jsx("button",{type:"button",onClick:()=>_("all"),className:"text-xs text-[var(--accent)] hover:underline",children:"显示全部"}):null]}),L.jsxs("button",{type:"button","aria-pressed":p==="directed",onClick:()=>_(W=>W==="directed"?"all":"directed"),className:Ve("w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",p==="directed"?"bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[L.jsxs("svg",{width:"26",height:"10",viewBox:"0 0 26 10",className:"shrink-0","aria-hidden":"true",children:[L.jsx("line",{x1:"1",y1:"5",x2:"19",y2:"5",stroke:$n.directed,strokeWidth:"1.8"}),L.jsx("polygon",{points:"18,2 25,5 18,8",fill:$n.directed})]}),L.jsx("span",{children:"A 指向 B（前置 / 因果 / 支撑）"})]}),L.jsxs("button",{type:"button","aria-pressed":p==="undirected",onClick:()=>_(W=>W==="undirected"?"all":"undirected"),className:Ve("w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",p==="undirected"?"bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[L.jsx("svg",{width:"26",height:"10",viewBox:"0 0 26 10",className:"shrink-0","aria-hidden":"true",children:L.jsx("line",{x1:"1",y1:"5",x2:"24",y2:"5",stroke:$n.undirected,strokeWidth:"1.8"})}),L.jsx("span",{children:"A 与 B 关联 / 跨篇共现"})]})]}),L.jsxs("div",{className:"pt-2 border-t border-[var(--border-default)] space-y-1.5",children:[L.jsxs("label",{className:"relative block",children:[L.jsx(Ea,{className:"h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"}),L.jsx("input",{value:k,onChange:W=>N(W.target.value),placeholder:"搜索概念…","aria-label":"搜索星图概念",className:"w-full h-8 pl-8 pr-7 rounded-lg bg-[var(--bg-app)] border border-[var(--border-strong)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"}),k?L.jsx("button",{type:"button","aria-label":"清空搜索",onClick:()=>N(""),className:"absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",children:L.jsx(en,{className:"h-3 w-3"})}):null]}),Jt.length>0?L.jsx("ul",{className:"rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] divide-y divide-[var(--border-default)] max-h-36 overflow-y-auto",children:Jt.map(W=>L.jsx("li",{children:L.jsxs("button",{type:"button",onClick:()=>{Ze(W),N("")},className:"w-full text-left px-2.5 py-1.5 text-xs text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2",children:[L.jsx("span",{className:"truncate",children:W.canonical_label}),L.jsx("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums shrink-0",children:W.mention_count??0})]})},W.id))}):null]})]}):null]}):null,E&&M==="canvas"&&we.length>0?L.jsx("div",{className:"absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-full max-w-md sm:max-w-lg px-3 pointer-events-none",children:L.jsxs("div",{className:"pointer-events-auto v2-glass-bar rounded-2xl px-4 py-3 space-y-2.5 shadow-lg v2-spotlight-enter",children:[ke?L.jsxs("div",{"aria-live":"polite",className:"flex items-center justify-between gap-3 border-b border-[var(--border-default)] pb-2",children:[L.jsxs("div",{className:"min-w-0 flex items-center gap-2",children:[L.jsx(tn,{className:Ve("h-3.5 w-3.5 shrink-0",R&&"v2-star-twinkle"),style:{color:Pt?.color??"var(--warm)"}}),L.jsxs("div",{className:"min-w-0 flex items-center gap-1.5",children:[L.jsx("span",{className:"text-xs font-medium text-[var(--warm)] shrink-0",children:Ce>=we.length&&!R?"星图已点亮":"刚刚点亮"}),L.jsx("span",{className:"text-xs text-[var(--ink-muted)] shrink-0","aria-hidden":"true",children:"·"}),L.jsx(Qe,{label:`定位并查看「${ke.canonical_label}」`,side:"top",children:L.jsxs("button",{type:"button",onClick:()=>{D(!1),G(!1),Ze(ke)},className:"reader-serif text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] truncate transition-colors",children:["「",ke.canonical_label,"」"]})}),Pt?L.jsxs("span",{className:"hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] shrink-0 max-w-32",children:[L.jsx("i",{className:"h-1.5 w-1.5 rotate-45 shrink-0",style:{backgroundColor:Pt.color}}),L.jsx("span",{className:"truncate",children:Pt.label})]}):null,ke.created_at?L.jsx("span",{className:"hidden md:inline text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0",children:Fs(ke.created_at)}):null]})]}),L.jsxs("span",{className:"text-xs font-medium text-[var(--ink-secondary)] tabular-nums shrink-0",children:[Ce," / ",we.length," 颗星辰"]})]}):null,L.jsxs("div",{className:"flex items-center gap-2",children:[L.jsx("button",{type:"button","aria-label":R?"暂停回放":"继续回放",onClick:()=>{!R&&Ce>=we.length&&S(1),G(W=>!W)},className:"h-7 w-7 inline-flex items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shrink-0",children:R?L.jsx(Ca,{className:"h-3.5 w-3.5"}):L.jsx(ka,{className:"h-3.5 w-3.5"})}),L.jsx("input",{type:"range","aria-label":"星图生长时间轴",min:1,max:we.length,value:Ce,onChange:W=>{G(!1),S(Number(W.target.value))},className:"flex-1 accent-[var(--accent)] cursor-pointer"}),L.jsx("div",{className:"inline-flex p-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[11px] tabular-nums shrink-0",children:[.5,1,2].map(W=>L.jsxs("button",{type:"button",onClick:()=>z(W),className:Ve("px-1.5 h-5 rounded-full transition-colors",F===W?"bg-[var(--bg-surface)] text-[var(--accent)] font-semibold shadow-xs":"text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"),children:[W,"x"]},W))}),L.jsx(Qe,{label:P?"已开启镜头跟随点亮星辰":"开启镜头自动跟随",side:"top",children:L.jsx("button",{type:"button","aria-label":"镜头跟随","aria-pressed":P,onClick:()=>A(W=>!W),className:Ve("v2-pressable p-1.5 rounded-full transition-colors",P?"bg-[var(--accent-soft)] text-[var(--accent)]":"text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"),children:L.jsx(Vs,{className:"h-3.5 w-3.5"})})}),L.jsx(Qe,{label:"重新播放",side:"top",children:L.jsx("button",{type:"button","aria-label":"重新播放",onClick:()=>{S(1),G(!0)},className:"v2-pressable p-1.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:L.jsx(Ns,{className:"h-3.5 w-3.5"})})}),L.jsx(Qe,{label:"退出回放",side:"top",children:L.jsx("button",{type:"button","aria-label":"退出回放",onClick:()=>{D(!1),G(!1)},className:"v2-pressable p-1.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:L.jsx(en,{className:"h-3.5 w-3.5"})})})]})]})}):null,ee.length>0&&M==="canvas"?L.jsxs("div",{className:"absolute bottom-4 right-4 z-10 v2-glass-bar flex items-center gap-0.5 p-1 rounded-full",children:[L.jsx(Qe,{label:"缩小星图",side:"top",children:L.jsx(rt,{size:"icon",variant:"ghost","aria-label":"缩小星图",onClick:()=>b.current?.zoomOut(),className:"h-7 w-7",children:L.jsx(Gs,{className:"h-3.5 w-3.5"})})}),L.jsx(Qe,{label:"放大星图",side:"top",children:L.jsx(rt,{size:"icon",variant:"ghost","aria-label":"放大星图",onClick:()=>b.current?.zoomIn(),className:"h-7 w-7",children:L.jsx(Sa,{className:"h-3.5 w-3.5"})})}),L.jsx(Qe,{label:"适配视野",side:"top",children:L.jsx(rt,{size:"icon",variant:"ghost","aria-label":"适配视野",onClick:()=>b.current?.fit(),className:"h-7 w-7",children:L.jsx(Hs,{className:"h-3.5 w-3.5"})})})]}):null]}),Ae&&yt?L.jsxs("aside",{"aria-label":"概念详情","data-side":"right","data-state":"open",className:"v2-sheet-content w-80 shrink-0 border-l border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col overflow-hidden",children:[L.jsxs("div",{className:"h-11 px-4 flex items-center justify-between border-b border-[var(--border-default)] shrink-0",children:[L.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"概念详情"}),L.jsx(Qe,{label:"关闭概念详情",side:"left",children:L.jsx("button",{type:"button","aria-label":"关闭概念详情",onClick:()=>Ze(null),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:L.jsx(en,{className:"h-4 w-4"})})})]}),L.jsxs("div",{className:"flex-1 overflow-y-auto p-4 space-y-4",children:[L.jsxs("div",{className:"space-y-2",children:[L.jsx("h3",{className:"reader-serif text-lg font-semibold text-[var(--ink-primary)] leading-snug",children:Ae.canonical_label}),L.jsxs("div",{className:"flex flex-wrap items-center gap-1.5",children:[It?L.jsxs(nn,{variant:"neutral",children:[L.jsx("i",{className:"h-1.5 w-1.5 rotate-45 inline-block shrink-0",style:{backgroundColor:It.color}}),L.jsx("span",{className:"truncate max-w-36",children:It.label})]}):null,L.jsx(nn,{variant:yt.badgeVariant,children:yt.badgeLabel}),L.jsxs(nn,{variant:"neutral",className:"tabular-nums",children:["提及 ",Ae.mention_count??0," 次"]})]})]}),L.jsxs("section",{"aria-label":"概念深挖与伴读入口",className:"v2-section-group p-3.5 space-y-3",children:[L.jsxs("div",{className:"flex items-center justify-between gap-2",children:[L.jsx("span",{className:"text-xs font-medium text-[var(--ink-secondary)]",children:"关联度与研读入口"}),L.jsxs("span",{className:"text-xs font-semibold tabular-nums text-[var(--ink-primary)]",children:["出现 ",Ae.mention_count??0," 次"]})]}),L.jsx("p",{className:"text-xs text-[var(--ink-muted)] leading-relaxed",children:"在个人资料库中追问该概念的来龙去脉，或直接跳转下方来源白板核对原文证据。"}),L.jsxs("div",{className:"space-y-2",children:[L.jsxs(Tt,{to:`/ask?question=${encodeURIComponent(`请结合我的全部资料，系统梳理「${Ae.canonical_label}」的定义、核心机制、关联概念与原文依据。`)}`,className:"v2-pressable w-full h-9 px-3.5 rounded-full inline-flex items-center justify-center gap-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors",children:[L.jsx(tn,{className:"h-3.5 w-3.5"}),L.jsx("span",{children:"AI 伴读深挖此概念"}),L.jsx(zs,{className:"h-3.5 w-3.5"})]}),g&&g.mentions.length>0?L.jsxs(Tt,{to:wa({graph:g.mentions[0].graph_id,focus:g.mentions[0].node_id}),className:"v2-pressable w-full h-8 px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-medium border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:[L.jsx(sr,{className:"h-3.5 w-3.5 text-[var(--accent)]"}),L.jsx("span",{children:"在白板中定位此概念"})]}):null]})]}),M==="canvas"?L.jsxs("div",{className:"flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1.5",children:[L.jsx("span",{className:"pl-1.5 text-xs text-[var(--ink-secondary)]",children:"星团聚焦范围"}),L.jsx(Da,{value:String(T),onValueChange:W=>w(Number(W)),ariaLabel:"星团聚焦范围",items:[{value:"1",label:"1 跳邻域"},{value:"2",label:"2 跳邻域"}]})]}):null,Ae.summary||Ae.description?L.jsx("p",{className:"text-sm text-[var(--ink-secondary)] leading-relaxed",children:Ae.summary||Ae.description}):null,v?L.jsxs("div",{className:"py-4 flex items-center gap-2 text-xs text-[var(--ink-muted)]",children:[L.jsx(lr,{className:"h-3.5 w-3.5 animate-spin"}),"加载出处与关联…"]}):g?L.jsxs(L.Fragment,{children:[g.mentions.length>0?L.jsxs("div",{className:"space-y-2",children:[L.jsxs("p",{className:"text-xs font-medium text-[var(--ink-muted)] tabular-nums",children:["来源出处（",g.mentions.length,"）"]}),L.jsx("ul",{className:"space-y-1.5",children:g.mentions.map(W=>L.jsx("li",{children:L.jsxs(Tt,{to:wa({graph:W.graph_id,focus:W.node_id}),className:"v2-paper-card block p-2.5 rounded-xl hover:bg-[var(--bg-subtle)] transition-colors",children:[L.jsxs("div",{className:"flex items-center justify-between gap-2 text-xs font-medium text-[var(--ink-primary)]",children:[L.jsx("span",{className:"truncate",children:W.graph_title}),L.jsx($s,{className:"h-3 w-3 text-[var(--ink-muted)] shrink-0"})]}),W.note?L.jsx("p",{className:"mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2",children:W.note}):null]})},`${W.graph_id}-${W.node_id}`))})]}):null,g.links.length>0?L.jsxs("div",{className:"space-y-2",children:[L.jsxs("p",{className:"text-xs font-medium text-[var(--ink-muted)] tabular-nums",children:["相连概念（",g.links.length,"）"]}),L.jsx("div",{className:"space-y-1.5",children:g.links.slice(0,12).map(W=>{const ne=W.from_concept===Ae.id?W.to_concept:W.from_concept,xe=ee.find(ct=>ct.id===ne);return xe?L.jsxs("button",{type:"button",onClick:()=>Ze(xe),className:"v2-paper-card v2-pressable w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] text-xs flex items-center justify-between gap-2",children:[L.jsx("span",{className:"truncate font-medium text-[var(--ink-primary)]",children:xe.canonical_label}),L.jsx(nn,{variant:"brand",children:to(W.relation_type)})]},W.id):null})})]}):null]}):null]})]}):null]})]})})}export{lg as default};
