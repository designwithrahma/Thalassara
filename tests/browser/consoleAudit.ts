import type { Page, TestInfo } from '@playwright/test';

/** Chromium's screenshot readback diagnostic is evidence of a driver stall, not an app exception.
 * Preserve it verbatim in both the transcript and structured report. Everything else still fails.
 */
export function isScreenshotReadbackWarning(message:string) {
  return /^\[\.WebGL-0x[0-9a-f]+\]GL Driver Message \(OpenGL, Performance, GL_CLOSE_PATH_NV, High\): GPU stall due to ReadPixels(?: \(this message will no longer repeat\))?$/.test(message);
}
export function auditConsole(page:Page,info:TestInfo,errors:string[]) {
  page.on('console',message=>{
    const text=message.text();
    if(message.type()==='warning' && isScreenshotReadbackWarning(text)) {
      console.log('BROWSER_DRIVER_PERFORMANCE_WARNING',text);
      info.annotations.push({type:'driver-performance-warning',description:text});
    } else if(message.type()==='error' || message.type()==='warning') errors.push(text);
  });
}
