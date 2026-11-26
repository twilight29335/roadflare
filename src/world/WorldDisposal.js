/**
 * WebGL Memory Safety & Recursive Hierarchy Disposal (`threejs-game-dev` §2).
 * Properly disposes geometries, materials, and textures when rebuilding world/road meshes.
 */

function disposeMaterial(mat) {
  if (!mat) return;
  for (const key of Object.keys(mat)) {
    const value = mat[key];
    if (value && value.isTexture) {
      value.dispose();
    }
  }
  mat.dispose();
}

export function disposeHierarchy(object3D, { disposeTextures = false } = {}) {
  if (!object3D) return;

  object3D.traverse((child) => {
    if (child.isMesh || child.isLine || child.isLineSegments || child.isPoints) {
      if (child.geometry) {
        child.geometry.dispose();
      }
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => (disposeTextures ? disposeMaterial(m) : m?.dispose()));
        } else {
          if (disposeTextures) {
            disposeMaterial(child.material);
          } else {
            child.material.dispose();
          }
        }
      }
    }
  });

  if (object3D.parent) {
    object3D.parent.remove(object3D);
  }
}
