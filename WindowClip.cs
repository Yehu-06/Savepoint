using System;
using Windows.Foundation;
using System.IO;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.WindowsRuntime;
using System.Drawing;
using System.Drawing.Imaging;
using Windows.Graphics.Capture;
using Windows.Graphics.DirectX;
using Windows.Graphics.DirectX.Direct3D11;
using Windows.Media.Core;
using Windows.Media.MediaProperties;
using Windows.Media.Transcoding;
using Windows.Media.Editing;
using Windows.Storage;
using Windows.Storage.Streams;

class WindowClip {
 [ComImport,Guid("3628E81B-3CAC-4C60-B7F4-23CE0E0C3356"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Factory {
  IntPtr CreateForWindow(IntPtr hwnd,ref Guid iid);
 }
 [DllImport("d3d11.dll")] static extern int D3D11CreateDevice(IntPtr adapter,int type,IntPtr software,uint flags,IntPtr levels,int count,uint sdk,out IntPtr device,out int level,out IntPtr context);
 [DllImport("d3d11.dll")] static extern int CreateDirect3D11DeviceFromDXGIDevice(IntPtr dxgi,out IntPtr device);
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr handle,out int pid);
 [DllImport("user32.dll")] static extern bool IsIconic(IntPtr handle);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr handle);
 [DllImport("user32.dll")] static extern IntPtr OpenInputDesktop(uint flags,bool inherit,uint access);
 [DllImport("user32.dll")] static extern bool CloseDesktop(IntPtr desktop);
 static string exe;
 static IntPtr window;
 static int pid;
 static volatile bool stop,invalid;
 static IDirect3DDevice Device(){
  IntPtr device,context,dxgi,result;
  int level;
  Marshal.ThrowExceptionForHR(D3D11CreateDevice(IntPtr.Zero,1,IntPtr.Zero,32,IntPtr.Zero,0,7,out device,out level,out context));
  var iid=new Guid("54ec77fa-1377-44e6-8c32-88fd5f44c84c");
  Marshal.ThrowExceptionForHR(Marshal.QueryInterface(device,ref iid,out dxgi));
  Marshal.ThrowExceptionForHR(CreateDirect3D11DeviceFromDXGIDevice(dxgi,out result));
  return (IDirect3DDevice)Marshal.GetObjectForIUnknown(result);
 }
 static bool Allowed(bool first){
  try{
   IntPtr h=GetForegroundWindow();
   if(h==IntPtr.Zero||IsIconic(h)||!IsWindowVisible(h)||(!first&&h!=window))return false;
   int id;
   GetWindowThreadProcessId(h,out id);
   if(!first&&id!=pid)return false;
   var d=OpenInputDesktop(0,false,1);
   if(d==IntPtr.Zero)return false;
   CloseDesktop(d);
   using(var p=Process.GetProcessById(id)){
    if(p.MainWindowHandle!=h||!String.Equals(p.MainModule.FileName,exe,StringComparison.OrdinalIgnoreCase))return false;
   }
   if(first){window=h;pid=id;}
   return true;
  }catch{return false;}
 }
 static T Wait<T>(IAsyncOperation<T> op){
  while(op.Status==AsyncStatus.Started)Thread.Sleep(10);
  return op.GetResults();
 }
 static void Record(string path,int ms,string expected){
  if(!Allowed(true)||!GraphicsCaptureSession.IsSupported())throw new InvalidOperationException("window");
  if(expected!=pid+":"+window)throw new InvalidOperationException("changed");
  var iid=new Guid("79c3f95b-31f7-4ec2-a464-632ef5d30760");
  var factory=(Factory)WindowsRuntimeMarshal.GetActivationFactory(typeof(GraphicsCaptureItem));
  var item=(GraphicsCaptureItem)Marshal.GetObjectForIUnknown(factory.CreateForWindow(window,ref iid));
  var size=item.Size;
  int w=size.Width,h=size.Height;
  if(w<320||h<180||(long)w*h>34000000)throw new InvalidOperationException("size");
  double scale=Math.Min(1,Math.Min(1280.0/w,720.0/h));
  uint width=(uint)(w*scale)/2*2,height=(uint)(h*scale)/2*2;
  var profile=MediaEncodingProfile.CreateMp4(VideoEncodingQuality.HD720p);
  profile.Audio=null; profile.Video.Width=width;profile.Video.Height=height;
  profile.Video.Bitrate=6000000;profile.Video.FrameRate.Numerator=30;profile.Video.FrameRate.Denominator=1;
  var raw=VideoEncodingProperties.CreateUncompressed(MediaEncodingSubtypes.Bgra8,(uint)w,(uint)h);
  raw.FrameRate.Numerator=30;raw.FrameRate.Denominator=1;
  var source=new MediaStreamSource(new VideoStreamDescriptor(raw));
  source.BufferTime=TimeSpan.Zero;
  source.Starting+=(s,a)=>a.Request.SetActualStartPosition(TimeSpan.Zero);
  var clock=new Stopwatch();
  using(File.Open(path,FileMode.CreateNew,FileAccess.Write)){}
  using(var device=Device())
  using(var pool=Direct3D11CaptureFramePool.CreateFreeThreaded(device,DirectXPixelFormat.B8G8R8A8UIntNormalized,4,size))
  using(var capture=pool.CreateCaptureSession(item))
  using(var output=Wait(FileRandomAccessStream.OpenAsync(path,FileAccessMode.ReadWrite))){
   var tc=new MediaTranscoder{HardwareAccelerationEnabled=true};
   var job=Wait(tc.PrepareMediaStreamSourceTranscodeAsync(source,output,profile));
   if(!job.CanTranscode)throw new InvalidOperationException(job.FailureReason.ToString());
   int frames=0;
   item.Closed+=(i,a)=>stop=true;
   source.SampleRequested+=(s,a)=>{
    try{
     if(stop||invalid)return;
     var wait=Stopwatch.StartNew();
     while(!stop&&!invalid&&wait.ElapsedMilliseconds<1800){
      if(window!=GetForegroundWindow()){
       if(!IsWindowVisible(window)){stop=true;return;}
       stop=true;return;
      }
      if(clock.ElapsedMilliseconds>=ms)return;
      if(clock.IsRunning&&clock.Elapsed.TotalMilliseconds<frames*1000.0/30){Thread.Sleep(2);continue;}
      var frame=pool.TryGetNextFrame();
      if(frame==null){Thread.Sleep(4);continue;}
      if(frame.ContentSize.Width!=w||frame.ContentSize.Height!=h){invalid=true;frame.Dispose();return;}
      if(!clock.IsRunning){clock.Start();Console.WriteLine("START "+DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());}
      var sample=MediaStreamSample.CreateFromDirect3D11Surface(frame.Surface,clock.Elapsed);
      sample.Processed+=(v,e)=>frame.Dispose();
      sample.Duration=TimeSpan.FromTicks(333333);
      a.Request.Sample=sample;frames++;
      return;
     }
    }catch{invalid=true;}
   };
   if(invalid||stop||!Allowed(false))throw new InvalidOperationException("focus");
   capture.StartCapture();
   using(var guard=new Timer(o=>{if(!stop&&!Allowed(false)){stop=true;}},null,0,80)){
    var action=job.TranscodeAsync();
    while(action.Status==AsyncStatus.Started)Thread.Sleep(20);
    action.GetResults();
   }
   Wait(output.FlushAsync());
   Console.WriteLine("FRAMES "+frames);
   if(invalid||frames==0)throw new InvalidOperationException("interrupted");
  }
 }
 static MemoryStream Read(IRandomAccessStream image){
  using(var reader=new DataReader(image.GetInputStreamAt(0))){
   var op=reader.LoadAsync((uint)image.Size);
   while(op.Status==AsyncStatus.Started)Thread.Sleep(10);
   byte[] b=new byte[op.GetResults()];
   reader.ReadBytes(b);return new MemoryStream(b);
  }
 }
 static void Merge(string[] args){
  var movie=new MediaComposition();
  double remaining=int.Parse(args[3]);
  for(int n=args.Length-1;n>=4&&remaining>0;n--){
   var segment=Wait(MediaClip.CreateFromFileAsync(Wait(StorageFile.GetFileFromPathAsync(args[n]))));
   double duration=segment.OriginalDuration.TotalMilliseconds;
   if(duration>remaining)segment.TrimTimeFromStart=TimeSpan.FromMilliseconds(duration-remaining);
   movie.Clips.Insert(0,segment);
   remaining-=duration;
  }
  if(movie.Duration.TotalMilliseconds<1200)throw new InvalidDataException("short");
  using(File.Open(args[1],FileMode.CreateNew,FileAccess.Write)){}
  var target=Wait(StorageFile.GetFileFromPathAsync(args[1]));
  var profile=movie.CreateDefaultEncodingProfile();
  profile.Audio=null;
  var task=movie.RenderToFileAsync(target,MediaTrimmingPreference.Precise,profile);
  while(task.Status==AsyncStatus.Started)Thread.Sleep(30);
  if(task.GetResults()!=TranscodeFailureReason.None)throw new InvalidDataException("render");
  Probe(args[1],args[2],true);
 }
 static void Probe(string path,string thumb,bool replay=false){
  var file=Wait(StorageFile.GetFileFromPathAsync(path));
  var clip=Wait(MediaClip.CreateFromFileAsync(file));
  var time=clip.OriginalDuration.TotalMilliseconds;
  if(replay?(time<1000||time>121000):(time<15000||time>30000))throw new InvalidDataException("duration "+time);
  var movie=new MediaComposition();movie.Clips.Add(clip);
  foreach(double point in new double[]{.48,.13,.86}){
   using(var image=Wait(movie.GetThumbnailAsync(TimeSpan.FromMilliseconds(time*point),320,0,VideoFramePrecision.NearestFrame)))
   using(var bytes=Read(image))
   using(var bmp=new Bitmap(bytes)){
    int bright=0;
    for(int y=1;y<bmp.Height;y+=5)for(int x=1;x<bmp.Width;x+=5)if(bmp.GetPixel(x,y).GetBrightness()>.07f)bright++;
    if(bright<10)continue;
    bmp.Save(thumb,ImageFormat.Jpeg);
    Console.WriteLine("VALID "+(int)time);
    return;
   }
  }
  throw new InvalidDataException("black");
 }
 static int Main(string[] args){
  try{
   if(args[0]=="merge"){Merge(args);return 0;}
   if(args[0]=="probe"){Probe(args[1],args[2]);return 0;}
   exe=args[1];
   if(args[0]=="watch"){
    string last="";
    Task.Run(()=>{Console.ReadLine();Environment.Exit(0);});
    while(true){
     string next=Allowed(true)?pid+":"+window:"-";
     if(next!=last){Console.WriteLine(next);last=next;}
     Thread.Sleep(500);
    }
   }
   Task.Run(()=>{var cmd=Console.ReadLine();if(cmd!="finish")invalid=true;stop=true;});
   Record(args[2],int.Parse(args[3]),args[4]);return 0;
  }catch(Exception e){Console.Error.WriteLine(e.GetType().Name+" "+e.HResult+" "+e.Message);return 1;}
 }
}
