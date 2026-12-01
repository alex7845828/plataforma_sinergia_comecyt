import { useId } from 'react';

export default function VenadoTutor({ pensando = false }) {
 const id = useId().replace(/:/g, '');
 return <svg className={`venado-tutor ${pensando ? 'venado-tutor--pensando' : ''}`} viewBox="0 0 200 220" fill="none" aria-hidden="true">
  <defs>
   <linearGradient id={`${id}-oro`} x1="45" y1="10" x2="160" y2="150" gradientUnits="userSpaceOnUse"><stop stopColor="#f6d992"/><stop offset="1" stopColor="#b77d31"/></linearGradient>
   <linearGradient id={`${id}-pelaje`} x1="70" y1="85" x2="140" y2="185" gradientUnits="userSpaceOnUse"><stop stopColor="#d6a66a"/><stop offset="1" stopColor="#9b6439"/></linearGradient>
   <linearGradient id={`${id}-capa`} x1="50" y1="160" x2="150" y2="220" gradientUnits="userSpaceOnUse"><stop stopColor="#3d9673"/><stop offset="1" stopColor="#0c493a"/></linearGradient>
  </defs>
  <ellipse cx="100" cy="208" rx="61" ry="8" fill="#062d25" opacity=".15"/>
  <g stroke={`url(#${id}-oro)`} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
   <path d="M80 88 64 60 58 28 63 13M63 54 41 41 34 22M59 34 45 15M67 66 39 64 27 51"/>
   <path d="m120 88 16-28 6-32-5-15m0 41 22-13 7-19m-25 12 14-19m-22 51 28-2 12-13"/>
  </g>
  <path d="M66 106C34 109 22 87 23 73c24-4 44 9 50 25" fill="#ad7647" stroke="#714a32" strokeWidth="2"/>
  <path d="M61 98C45 97 36 88 34 82c14 1 23 7 27 16" fill="#edc5a0"/>
  <path d="M134 106c32 3 44-19 43-33-24-4-44 9-50 25" fill="#ad7647" stroke="#714a32" strokeWidth="2"/>
  <path d="M139 98c16-1 25-10 27-16-14 1-23 7-27 16" fill="#edc5a0"/>
  <path d="M53 202c0-34 17-48 47-48s47 14 47 48c-25 13-69 13-94 0" fill={`url(#${id}-capa)`}/>
  <path d="m77 161 23 30 23-30-23 11Z" fill="#e4c784"/>
  <path d="M100 77c-28 0-43 21-41 48 1 14 11 24 19 33 11 13 33 13 44 0 8-9 18-19 19-33 2-27-13-48-41-48" fill={`url(#${id}-pelaje)`}/>
  <path d="M100 81c-10 15-14 36-17 49h34c-3-13-7-34-17-49" fill="#f1d4a6" opacity=".7"/>
  <path d="M76 133c-9 20 2 36 24 36s33-16 24-36c-8-14-40-14-48 0" fill="#fff0d5"/>
  <g className="venado-tutor__yeux" fill="#2d241e"><ellipse cx="78" cy="119" rx="5" ry="7"/><ellipse cx="122" cy="119" rx="5" ry="7"/></g>
  <g fill="white"><circle cx="80" cy="117" r="1.8"/><circle cx="124" cy="117" r="1.8"/></g>
  <path d="M91 139q9-7 18 0c0 10-18 10-18 0" fill="#3c3027"/>
  <path d="M100 147v5m-8 0q8 8 16 0" stroke="#62432f" strokeWidth="2" strokeLinecap="round"/>
  <ellipse cx="70" cy="134" rx="6" ry="3" fill="#e7957f" opacity=".55"/><ellipse cx="130" cy="134" rx="6" ry="3" fill="#e7957f" opacity=".55"/>
  <g fill="#fff0d5"><ellipse cx="85" cy="91" rx="2" ry="3" transform="rotate(-25 85 91)"/><ellipse cx="115" cy="91" rx="2" ry="3" transform="rotate(25 115 91)"/></g>
  <circle cx="100" cy="190" r="8" fill={`url(#${id}-oro)`}/><path d="m100 185 1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5Z" fill="#174f3e"/>
  <g className="venado-tutor__etoiles" fill="#edce8f"><path d="m23 116 2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM172 143l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/><circle cx="169" cy="105" r="2"/><circle cx="35" cy="158" r="2"/></g>
 </svg>;
}
