using System;
using System.Drawing;
using System.Windows.Forms;
using System.Diagnostics;
class Target:Form{
 Stopwatch sw=Stopwatch.StartNew();
 Timer timer=new Timer();
 bool second=false;
 readonly bool clipTrial=Environment.GetEnvironmentVariable("TEST_CLIP_LIVE")=="1";
 readonly bool interruption=Environment.GetEnvironmentVariable("TEST_INTERRUPT")=="1";
 readonly bool diary=Environment.GetEnvironmentVariable("TEST_DIARY")=="1";
 long foregroundStart=-1;
 bool focused;
 int frames;long last,worst;
 [System.Runtime.InteropServices.DllImport("user32.dll")]
 static extern bool SetForegroundWindow(IntPtr window);
 [System.Runtime.InteropServices.DllImport("user32.dll")]
 static extern IntPtr GetForegroundWindow();
 bool live=Environment.GetEnvironmentVariable("TEST_AUTOMATIC")=="1" || Environment.GetEnvironmentVariable("TEST_DIARY")=="1";
 public Target(){

 Text="Savepoint · Prueba local de vídeo";Size=new Size(880,500);
 Shown+=(o,e)=>{
    // Let Savepoint finish minimizing before requesting focus once in the diary trial.
    var ready=new Timer{Interval=Environment.GetEnvironmentVariable("TEST_DIARY")=="1"?900:1};
    ready.Tick+=(sender,eventArgs)=>{
        ready.Stop();ready.Dispose();
        Activate();Focus();Console.WriteLine("focus "+SetForegroundWindow(Handle));
    };
    ready.Start();
 };
 DoubleBuffered=true;timer.Interval=16;
 timer.Tick+=(o,e)=>{

 if(live&&frames%100==0)System.IO.File.AppendAllText("focus.log",sw.ElapsedMilliseconds+" foreground="+(GetForegroundWindow()==Handle)+" active="+(ActiveForm==this)+" visible="+Visible+Environment.NewLine);
 if(diary){
   bool nowFocused=GetForegroundWindow()==Handle;
   if(nowFocused!=focused){
     focused=nowFocused;
     foregroundStart=focused?sw.ElapsedMilliseconds:-1;
     System.IO.File.AppendAllText("focus.log",sw.ElapsedMilliseconds+" foreground="+focused+Environment.NewLine);
   }
   if((focused&&sw.ElapsedMilliseconds-foregroundStart>=60000)||sw.Elapsed.TotalSeconds>=110)Close();
 }else if(sw.Elapsed.TotalSeconds>(interruption?52:clipTrial?35:28))Close();
 if(interruption&&!second&&System.IO.File.Exists("interrupt.flag")){
   second=true;
   using(var pause=new Form{Text="Pausa de prueba",Size=new Size(360,200),BackColor=Color.DarkSlateBlue})
   using(var resume=new Timer{Interval=3000}){
     pause.Shown+=(sender,args)=>resume.Start();
     resume.Tick+=(sender,args)=>pause.Close();
     pause.ShowDialog(this);
   }
 }
 if(!second&&sw.Elapsed.TotalSeconds>2&&Environment.GetEnvironmentVariable("TEST_SWITCH")=="1"){
 second=true;new Form{Text="Cambio de ventana",Size=new Size(650,390),BackColor=Color.Red}.Show();
 }
 Invalidate();};timer.Start();
 }
 protected override void OnPaint(PaintEventArgs e){
 frames++;
 long t=sw.ElapsedMilliseconds;
 worst=Math.Max(worst,t-last);last=t;
 if(frames%100==0){Console.WriteLine(t+" "+frames+" "+worst+" "+(ActiveForm==this));worst=0;}
 var g=e.Graphics;g.Clear(Color.MidnightBlue);
 if(diary)g.DrawString(focused?"Prueba en primer plano. Mantén esta ventana activa.":"Haz clic aquí para iniciar la prueba de captura.",Font,Brushes.White,60,45);
 g.FillEllipse(Brushes.Turquoise,(float)(Width*.4+Width*.32*Math.Cos(sw.Elapsed.TotalSeconds)),100,150,150);
 g.DrawString("SAVEPOINT     /     "+sw.Elapsed.ToString(),Font,Brushes.White,60,320);
 }
 static void Main(){Application.Run(new Target());}
}