import {describe,it,expect} from 'vitest';
import {isScreenshotReadbackWarning} from '../browser/consoleAudit';
describe('browser diagnostic classification',()=>{
  it('recognizes only the exact screenshot driver stall diagnostic',()=>{
    expect(isScreenshotReadbackWarning('[.WebGL-0x32ec003c5c00]GL Driver Message (OpenGL, Performance, GL_CLOSE_PATH_NV, High): GPU stall due to ReadPixels')).toBe(true);
  });
  it('does not exempt application, shader or different GPU warnings',()=>{
    for(const message of ['No collision-free camera path','Shader compilation failed','Audio playback unavailable','GPU reset','GPU stall due to ReadPixels','[.WebGL-0x32ec003c5c00]GL Driver Message (OpenGL, Performance, GL_CLOSE_PATH_NV, High): GPU crash'])expect(isScreenshotReadbackWarning(message)).toBe(false);
  });
});
