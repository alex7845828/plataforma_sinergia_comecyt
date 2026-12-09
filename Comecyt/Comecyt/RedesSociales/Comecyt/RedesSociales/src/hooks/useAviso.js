import {useCallback} from 'react';
import {notificar} from '../services/alertas';
const vacio={visible:false,message:'',type:'info'};
export default function useAviso(){
 const setAviso=useCallback(valor=>{if(typeof valor==='function'||!valor)return;if(typeof valor==='string'){void notificar(valor,'error');return;}if(valor.visible&&valor.message)void notificar(valor.message,valor.type||'info');},[]);
 return [vacio,setAviso];
}
