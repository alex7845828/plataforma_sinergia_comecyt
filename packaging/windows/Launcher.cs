using System;
using System.IO;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using System.Threading;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Collections.Generic;
class Launcher : Form {
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr a,string n);
 [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr h,int c,IntPtr p,uint len);
 [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr h,IntPtr process);
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
 [StructLayout(LayoutKind.Sequential)] struct Basic {public long perProcess,perJob;public uint flags;public UIntPtr min,max;public uint active;public UIntPtr affinity;public uint priority,scheduling;}
 [StructLayout(LayoutKind.Sequential)] struct Io {public ulong a,b,c,d,e,f;}
 [StructLayout(LayoutKind.Sequential)] struct Extended {public Basic basic;public Io io;public UIntPtr a,b,c,d;}
 string data,url="";Process node;IntPtr job;Label state;Button open;bool closing=false;System.Windows.Forms.Timer timer;
 static void ShowFile(string path){Process.Start(new ProcessStartInfo(path){UseShellExecute=true});}
 Button MakeButton(string title,int y,Action action){var b=new Button{Text=title,Left=28,Top=y,Width=470,Height=40,FlatStyle=FlatStyle.Flat};b.Click+=(s,e)=>action();Controls.Add(b);return b;}
 Launcher(string dir){data=dir;Directory.CreateDirectory(data);Text="ÁGORA · Laboratorio de pruebas";ClientSize=new Size(530,430);StartPosition=FormStartPosition.CenterScreen;FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;BackColor=Color.FromArgb(245,248,242);Font=new Font("Segoe UI",10);
  Controls.Add(new Label{Text="ÁGORA · COMECYT",Font=new Font("Segoe UI",23,FontStyle.Bold),ForeColor=Color.FromArgb(20,65,50),Left=26,Top=22,Width=480,Height=45});
  state=new Label{Text="Preparando la plataforma…",Left=28,Top=85,Width=470,Height=65};Controls.Add(state);
  open=MakeButton("Abrir plataforma",150,()=>ShowFile(url));open.Enabled=false;
  MakeButton("Ver mis cuentas de demostración",200,()=>{var p=Path.Combine(data,"Accesos.txt");if(File.Exists(p))ShowFile(p);else MessageBox.Show("Las cuentas se crearán durante el primer inicio.");});
  MakeButton("Configurar clave del tutor",250,()=>{var p=Path.Combine(data,"Tutor.env");if(File.Exists(p))Process.Start("notepad.exe","\""+p+"\"");else MessageBox.Show("Espera a que termine el primer inicio.");});
  MakeButton("Abrir carpeta de datos y registros",300,()=>ShowFile(data));MakeButton("Detener y salir",350,()=>Close());
  Shown+=(s,e)=>Start();FormClosing+=(s,e)=>{if(closing)return;e.Cancel=true;closing=true;state.Text="Guardando y cerrando la base de datos…";open.Enabled=false;timer.Stop();ThreadPool.QueueUserWorkItem(x=>{try{if(node!=null&&!node.HasExited){node.StandardInput.WriteLine("salir");if(!node.WaitForExit(10000))node.Kill();}}catch{}if(job!=IntPtr.Zero)CloseHandle(job);BeginInvoke(new Action(()=>Close()));});};
 }
 void Start(){try{
  var status=Path.Combine(data,"estado.json");if(File.Exists(status))File.Delete(status);
  job=CreateJobObject(IntPtr.Zero,null);var limits=new Extended();limits.basic.flags=0x2000;int size=Marshal.SizeOf(limits);IntPtr p=Marshal.AllocHGlobal(size);Marshal.StructureToPtr(limits,p,false);bool configured=SetInformationJobObject(job,9,p,(uint)size);Marshal.FreeHGlobal(p);if(!configured)throw new Exception("No se pudo preparar el cierre seguro de los procesos.");
  node=new Process{StartInfo=new ProcessStartInfo(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"runtime","node.exe"),"\""+Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"arranque.cjs")+"\" \""+data+"\""){UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true}};
  node.OutputDataReceived+=(s,e)=>{};node.ErrorDataReceived+=(s,e)=>{};node.Start();if(!AssignProcessToJobObject(job,node.Handle)){node.Kill();throw new Exception("No se pudo supervisar la plataforma.");}node.BeginOutputReadLine();node.BeginErrorReadLine();
  timer=new System.Windows.Forms.Timer{Interval=600};timer.Tick+=(s,e)=>{try{if(File.Exists(status)){var o=new JavaScriptSerializer().Deserialize<Dictionary<string,string>>(File.ReadAllText(status));state.Text=o["texto"];url=o["url"];open.Enabled=url.Length>0&&!node.HasExited;}if(node.HasExited){open.Enabled=false;timer.Stop();}}catch{}};timer.Start();
 }catch(Exception e){state.Text=e.Message;timer=new System.Windows.Forms.Timer();}}
 [STAThread] static void Main(string[] args){string data=args.Length==2&&args[0]=="/data"?Path.GetFullPath(args[1]):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AgoraPruebas","datos");string key=Convert.ToBase64String(System.Security.Cryptography.SHA256.Create().ComputeHash(System.Text.Encoding.UTF8.GetBytes(data.ToLowerInvariant()))).Replace('/','_');bool created;using(var mutex=new Mutex(true,"Local\\AgoraPruebas-"+key,out created)){if(!created){MessageBox.Show("ÁGORA ya está abierta. Usa su ventana para abrir o detener la plataforma.");return;}Application.EnableVisualStyles();Application.Run(new Launcher(data));}}
}
