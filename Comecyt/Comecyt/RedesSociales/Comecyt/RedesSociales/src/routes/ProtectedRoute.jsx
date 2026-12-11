import {Navigate,Outlet,useLocation} from 'react-router-dom';
import {useAuth} from '../context/auth';
export default function ProtectedRoute({allowedRoles,children}){
 const {user,role,loading,isAuthenticated,errorSesion,reintentarSesion,logout}=useAuth();const location=useLocation();
 if(loading)return <p role="status" style={{padding:40}}>Verificando acceso…</p>;
 if(errorSesion)return <section className="recuperacion-pantalla" aria-labelledby="error-sesion">
  <h1 id="error-sesion">No pudimos comprobar tu sesión</h1>
  <p>Revisa tu conexión y vuelve a intentarlo. Tu avance guardado se conserva.</p>
  <button type="button" onClick={reintentarSesion}>Reintentar</button>
  <button type="button" onClick={logout}>Ir al acceso</button>
 </section>;
 if(!isAuthenticated||!user)return <Navigate to="/login" replace state={{desde:location.pathname+location.search+location.hash}}/>;
 if(allowedRoles&&!allowedRoles.includes(role))return <Navigate to={role==='admin'?'/admin/inicio':role==='docente'?'/docente/inicio':'/inicio'} replace/>;
 return children||<Outlet/>;
}
