import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';
import '../Css/Alertas.css';
const base={confirmButtonText:'Entendido',cancelButtonText:'Cancelar',confirmButtonColor:'#23664b',cancelButtonColor:'#59645e',heightAuto:false,customClass:{container:'agora-alertas',popup:'agora-alerta'}};
let cola=Promise.resolve();
function mostrar(opciones){const tarea=cola.then(()=>Swal.fire({...base,...opciones}));cola=tarea.catch(()=>{});return tarea;}
export function avisar(texto,tipo='info'){return mostrar({text:String(texto),icon:['success','error','warning','info','question'].includes(tipo)?tipo:'info',title:tipo==='error'?'No se pudo completar':tipo==='success'?'Listo':'ÁGORA'});}
export async function confirmar(texto){const resultado=await mostrar({title:'Confirma esta acción',text:String(texto),icon:'warning',showCancelButton:true,confirmButtonText:'Sí, continuar',focusCancel:true,allowOutsideClick:false});return resultado.isConfirmed;}
export function notificar(texto,tipo='info'){if(!texto)return Promise.resolve();return mostrar({text:String(texto),icon:tipo,toast:true,position:'top-end',showConfirmButton:false,showCloseButton:true,closeButtonAriaLabel:'Cerrar aviso',timer:tipo==='error'?undefined:4500,timerProgressBar:true});}
export const toast={success:mensaje=>notificar(mensaje,'success'),error:mensaje=>notificar(mensaje,'error')};
