using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.IO;

// Solo la ventana principal del ejecutable autorizado. Sin captura de escritorio.
class WindowPhoto {
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr handle,out int pid);
 [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr handle,IntPtr dc,uint flags);
 [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr handle,out Rect bounds);
 [StructLayout(LayoutKind.Sequential)] struct Rect {public int left,top,right,bottom;}

 static bool Allowed(IntPtr handle,string expected) {
   if(handle==IntPtr.Zero || handle!=GetForegroundWindow())return false;
   int pid;
   GetWindowThreadProcessId(handle,out pid);
   using(var p=Process.GetProcessById(pid)){
     return handle==p.MainWindowHandle && String.Equals(p.MainModule.FileName,expected,StringComparison.OrdinalIgnoreCase);
   }
 }
 static int Main(string[] args){
  try{
   SetProcessDPIAware();
   if(args.Length!=1)return 1;
   var handle=GetForegroundWindow();
   if(!Allowed(handle,args[0]))return 2;
   Rect size;
   if(!GetClientRect(handle,out size)||size.right<320||size.bottom<180||(long)size.right*size.bottom>34000000)return 3;
   using(var frame=new Bitmap(size.right,size.bottom,PixelFormat.Format24bppRgb)){
    using(var g=Graphics.FromImage(frame)){
      var dc=g.GetHdc();
      try{if(!PrintWindow(handle,dc,3))return 4;}
      finally{g.ReleaseHdc(dc);}
    }
    if(!Allowed(handle,args[0]))return 2;
    int bright=0;
    for(int y=1;y<size.bottom;y+=16)for(int x=1;x<size.right;x+=16){
      if(frame.GetPixel(x,y).GetBrightness()>.07f)bright++;
    }
    if(bright<((long)size.right*size.bottom)/12800)return 5;
    var scale=Math.Min(1.0,1920.0/Math.Max(size.right,size.bottom));
    using(var output=new Bitmap(frame,(int)(size.right*scale),(int)(size.bottom*scale)))
    using(var buffer=new MemoryStream()){
      output.Save(buffer,ImageFormat.Jpeg);
      buffer.WriteTo(Console.OpenStandardOutput());
    }
   }
   return 0;
  }catch{return 6;}
 }
}