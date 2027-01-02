import{h as s,i as n,I as l,j as e,f as c,b as h}from"./index-CD7vKubG.js";import{I as d}from"./formatDate-CqfqDFAO.js";/**
 * @license lucide-react v0.487.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const f=[["path",{d:"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8",key:"1357e3"}],["path",{d:"M3 3v5h5",key:"1xhq8a"}],["path",{d:"M12 7v5l4 2",key:"1fdv2h"}]],m=s("history",f);function x({post:a,className:r,priority:o=!1}){if(n(a.thumbnailUrl)){const t=l(a.category);return e.jsx("div",{className:h("flex items-end p-5",r),style:{color:t,background:`color-mix(in srgb, ${t} 12%, var(--card))`},children:c(a.category)&&e.jsx("span",{lang:"en",className:"text-3xl font-normal leading-none",style:{fontFamily:'"Source Serif 4", serif'},children:a.category})})}const i=o?{fetchpriority:"high"}:void 0;return e.jsx(d,{src:a.thumbnailUrl,alt:"",loading:o?"eager":"lazy",className:r,...i})}export{m as H,x as P};
