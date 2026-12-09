import {Navigate,Outlet,useLocation} from 'react-router-dom';
import {useAuth} from '../context/auth';
export default function ProtectedRoute({allowedRoles,children}){
 const {user,role,loading,isAuthenticated}=useAuth();const location=useLocation();
 if(loading)return <p role="status" style={{padding:40}}>Verificando acceso…</p>;
 if(!isAuthenticated||!user)return <Navigate to="/login" replace state={{desde:location.pathname}}/>;
 if(allowedRoles&&!allowedRoles.includes(role))return <Navigate to={role==='admin'?'/admin/inicio':role==='docente'?'/docente/inicio':'/inicio'} replace/>;
 return children||<Outlet/>;
}
