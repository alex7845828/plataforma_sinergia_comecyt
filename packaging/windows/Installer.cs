using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;
using System.Diagnostics;
class Installer {
 [STAThread] static int Main(string[] args){bool silent=Array.IndexOf(args,"/silent")>=0;string dest=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","AgoraPruebas");foreach(string arg in args)if(arg.StartsWith("/dest="))dest=Path.GetFullPath(arg.Substring(6));
  Application.EnableVisualStyles();
  if(!silent&&MessageBox.Show("Se instalará ÁGORA para pruebas en este usuario de Windows. Incluye una base local independiente y cuentas de demostración.\n\nDestino: "+dest+"\n\n¿Instalar?","Instalar ÁGORA",MessageBoxButtons.OKCancel,MessageBoxIcon.Information)!=DialogResult.OK)return 0;
  try{Directory.CreateDirectory(dest);using(var input=Assembly.GetExecutingAssembly().GetManifestResourceStream("Payload"))using(var zip=new ZipArchive(input,ZipArchiveMode.Read))foreach(var entry in zip.Entries){string file=Path.GetFullPath(Path.Combine(dest,entry.FullName));if(!file.StartsWith(dest.TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new Exception("Ruta inválida en el paquete.");if(entry.Name.Length==0){Directory.CreateDirectory(file);continue;}Directory.CreateDirectory(Path.GetDirectoryName(file));using(var src=entry.Open())using(var target=new FileStream(file,FileMode.Create,FileAccess.Write))src.CopyTo(target);}
   if(!silent){Type type=Type.GetTypeFromProgID("WScript.Shell");dynamic shell=Activator.CreateInstance(type);dynamic shortcut=shell.CreateShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"ÁGORA Pruebas.lnk"));shortcut.TargetPath=Path.Combine(dest,"Agora.exe");shortcut.WorkingDirectory=dest;shortcut.Description="ÁGORA · Plataforma local de pruebas";shortcut.Save();MessageBox.Show("Instalación terminada. Usa el acceso directo ÁGORA Pruebas del escritorio.\n\nEl primer inicio prepara la base de datos. Puedes consultar las cuentas desde la ventana de ÁGORA.\n\nLee LEEME.txt para los requisitos y limitaciones.","ÁGORA");}return 0;
  }catch(Exception e){if(!silent)MessageBox.Show("No se pudo completar la instalación. Cierra ÁGORA e inténtalo de nuevo.\n"+e.Message,"ÁGORA");Console.Error.WriteLine(e.Message);return 1;}
 }
}
