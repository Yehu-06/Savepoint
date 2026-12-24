using System;
using System.Drawing;
using System.Windows.Forms;
using System.Diagnostics;
class Target:Form{
 Stopwatch sw=Stopwatch.StartNew();
 Timer timer=new Timer();
 bool second=false;
 int frames;long last,worst;
 [System.Runtime.InteropServices.DllImport("user32.dll")]
 static extern bool SetForegroundWindow(IntPtr window);
 [System.Runtime.InteropServices.DllImport("user32.dll")]
 static extern IntPtr GetForegroundWindow();
 bool live=Environment.GetEnvironmentVariable("TEST_AUTOMATIC")=="1";
 public Target(){

 Text="Savepoint · Prueba local de vídeo";Size=new Size(880,500);
 Shown+=(o,e)=>{Activate();Focus();Console.WriteLine("focus "+SetForegroundWindow(Handle));};
 DoubleBuffered=true;timer.Interval=16;
 timer.Tick+=(o,e)=>{

 if(live&&frames%100==0)System.IO.File.AppendAllText("focus.log",sw.ElapsedMilliseconds+" foreground="+(GetForegroundWindow()==Handle)+" active="+(ActiveForm==this)+" visible="+Visible+Environment.NewLine);
 if(sw.Elapsed.TotalSeconds>(Environment.GetEnvironmentVariable("TEST_DIARY")=="1"?60:28))Close();
 if(!second&&sw.Elapsed.TotalSeconds>2&&Environment.GetEnvironmentVariable("TEST_SWITCH")=="1"){
 second=true;new Form{Text="Cambio de ventana",BackColor=Color.Red}.Show();
 }
 Invalidate();};timer.Start();
 }
 protected override void OnPaint(PaintEventArgs e){
 frames++;
 long t=sw.ElapsedMilliseconds;
 worst=Math.Max(worst,t-last);last=t;
 if(frames%100==0){Console.WriteLine(t+" "+frames+" "+worst+" "+(ActiveForm==this));worst=0;}
 var g=e.Graphics;g.Clear(Color.MidnightBlue);
 g.FillEllipse(Brushes.Turquoise,(float)(Width*.4+Width*.32*Math.Cos(sw.Elapsed.TotalSeconds)),100,150,150);
 g.DrawString("SAVEPOINT     /     "+sw.Elapsed.ToString(),Font,Brushes.White,60,320);
 }
 static void Main(){Application.Run(new Target());}
}