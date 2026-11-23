import { Outlet } from "react-router-dom";
import AdminTopbar from "../Components/AdminTopbar.jsx";
import AdminSidebar from "../Components/AdminSidebar.jsx";
import "../Css/AdminLayout.css";
import "../Css/ExperienciaAlumno.css";

function AdminLayout() {

  return (
    <div className="admin-layout">
      <AdminTopbar />

      <div className="admin-body">
        <AdminSidebar />

        <main className="admin-content experiencia-alumno">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
