import {useState,useEffect,useRef} from 'react';
import {notificar} from '../services/alertas';
export default function useEstadoAlerta(inicial='',tipo='error'){
 const [mensaje,setMensaje]=useState(inicial);const anterior=useRef('');
 useEffect(()=>{if(typeof mensaje==='string'&&mensaje&&mensaje!==anterior.current)void notificar(mensaje,tipo);anterior.current=mensaje;},[mensaje,tipo]);
 return [mensaje,setMensaje];
}
