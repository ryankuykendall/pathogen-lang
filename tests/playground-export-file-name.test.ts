// The name an export is offered under (playground/utils/export-file-name.ts;
// docs/exporting.md "The file's name"): the workspace, the program's folder when
// it is in one, and the program's file name, with `--` between. One rule,
// whether the workspace has one program or several.
import { describe, expect, it } from 'vitest';

import { exportFileName, programFileParts, safeFileName, slugInAddress } from '../playground/utils/export-file-name';

describe('a program at the workspace’s root: <workspace>--<program>', () => {
  const cartons = { workspaceName: 'Cartons', slug: 'cartons' };

  it('each of several programs has a name of its own', () => {
    const main = exportFileName({ ...cartons, program: 'main.pathogen', format: 'svg' });
    const large = exportFileName({ ...cartons, program: 'large.pathogen', format: 'svg' });
    expect(main).toBe('cartons--main.svg');
    expect(large).toBe('cartons--large.svg');
  });

  it('a workspace with one program is named the same way', () => {
    expect(exportFileName({ workspaceName: 'Gear train', slug: 'gear-train', program: 'main.pathogen', format: 'svg' })).toBe('gear-train--main.svg');
  });

  it('for every format', () => {
    expect(exportFileName({ ...cartons, program: 'large.pathogen', format: 'pdf' })).toBe('cartons--large.pdf');
    expect(exportFileName({ ...cartons, program: 'large.pathogen', format: 'png' })).toBe('cartons--large.png');
  });
});

describe('a program in a folder: <workspace>--<folder>--<program>', () => {
  const cartons = { workspaceName: 'Cartons', slug: 'cartons' };

  it('the folder is a part of its own', () => {
    expect(exportFileName({ ...cartons, program: 'tries/large.pathogen', format: 'svg' })).toBe('cartons--tries--large.svg');
    expect(exportFileName({ ...cartons, program: '/tries/large.pathogen', format: 'svg' })).toBe('cartons--tries--large.svg');
  });

  it('a folder inside a folder is two parts', () => {
    expect(exportFileName({ ...cartons, program: 'tries/small/large.pathogen', format: 'svg' })).toBe('cartons--tries--small--large.svg');
  });

  it('so a program in a folder and a program with a hyphen in its name don’t share a file name', () => {
    const inFolder = exportFileName({ ...cartons, program: 'tries/large.pathogen', format: 'svg' });
    const hyphened = exportFileName({ ...cartons, program: 'tries-large.pathogen', format: 'svg' });
    expect(inFolder).toBe('cartons--tries--large.svg');
    expect(hyphened).toBe('cartons--tries-large.svg');
  });

  it('nor do two programs of one name in two folders', () => {
    expect(exportFileName({ ...cartons, program: 'tries/large.pathogen', format: 'svg' })).not.toBe(exportFileName({ ...cartons, program: 'final/large.pathogen', format: 'svg' }));
  });
});

describe('the workspace’s part', () => {
  it('is the slug in its address', () => {
    expect(exportFileName({ workspaceName: 'My Cartons!', slug: 'my-cartons', program: 'main.pathogen', format: 'svg' })).toBe('my-cartons--main.svg');
  });

  it('with no slug in the address, the workspace’s name, made safe for a file', () => {
    expect(exportFileName({ workspaceName: 'My cartons', slug: null, program: 'main.pathogen', format: 'svg' })).toBe('My-cartons--main.svg');
    expect(exportFileName({ workspaceName: '', slug: null, program: 'main.pathogen', format: 'svg' })).toBe('untitled--main.svg');
  });
});

describe('an export that isn’t of a program (a snapshot)', () => {
  it('is named after the thing alone', () => {
    expect(exportFileName({ workspaceName: 'Scatter Rings #3', slug: null, program: null, format: 'svg' })).toBe('Scatter-Rings-3.svg');
    expect(exportFileName({ workspaceName: '', slug: null, program: null, format: 'png' })).toBe('untitled.png');
  });
});

describe('the slug in a workspace’s address', () => {
  it.each([
    ['/workspace/cartons--5OyyI5SFe0YPyfhtjl_R_', 'cartons'],
    ['/workspace/a-carton-s-blank--4D~1H4NJXibuv8Ai6HPSJ', 'a-carton-s-blank'],
    ['/workspace/cartons--5OyyI5SFe0YPyfhtjl_R_/snapshots/2', 'cartons'],
    // An id can hold `--` itself: the slug is what comes before the first.
    ['/workspace/cartons--4kLrxyq5E--3mTmaUm4cCD', 'cartons'],
  ])('%s is %s', (pathname, slug) => {
    expect(slugInAddress(pathname)).toBe(slug);
  });

  it.each(['/workspace/5OyyI5SFe0YPyfhtjl_R_', '/workspace/scratch', '/workspaces', '/blog/a-carton-from-three-numbers', '/'])('%s has none', (pathname) => {
    expect(slugInAddress(pathname)).toBeNull();
  });
});

describe('the parts', () => {
  it('a name is made safe for a file', () => {
    expect(safeFileName("A carton's blank: 300 by 200")).toBe('A-carton-s-blank-300-by-200');
  });

  it('a program’s parts are its folders and its file name without .pathogen', () => {
    expect(programFileParts('main.pathogen')).toEqual(['main']);
    expect(programFileParts('try sizes.pathogen')).toEqual(['try-sizes']);
    expect(programFileParts('tries/large.pathogen')).toEqual(['tries', 'large']);
  });
});
