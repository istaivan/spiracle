import * as THREE from 'three';
import { MobileControls } from './rosieMobileControls.js';

/**
 * PlayerController - Handles player movement and physics
 */
class PlayerController {
  constructor(player, options = {}) {
    this.player = player;

    // Configuration
    this.moveSpeed = options.moveSpeed || 40;
    this.jumpForce = options.jumpForce || 15;
    this.gravity = options.gravity || 30;
    this.groundLevel = options.groundLevel || 1; // Assuming base ground is at y=0, player bottom at y=0.4
    this.world = options.world || null;

    // State
    this.velocity = new THREE.Vector3();
    this.isOnGround = true;
    this.canJump = true;
    this.jumpCount = 0;
    this.lastJumpPressTime = 0;
    this.keys = {};
    this.cameraMode = 'third-person'; // Default camera mode

    // Setup input handlers
    this.setupInput();

    // Initialize mobile controls (handles its own detection and activation)
    this.mobileControls = new MobileControls(this);
  }

  setupInput() {
    this._onKeyDown = (e) => {
      this.keys[e.code] = true;
    };
    this._onKeyUp = (e) => {
      this.keys[e.code] = false;
    };
    document.addEventListener('keydown', this._onKeyDown);
    document.addEventListener('keyup', this._onKeyUp);
  }

  setCameraMode(mode) {
    this.cameraMode = mode;
  }

  /**
   * Updates the player's state, velocity, and position.
   * @param {number} deltaTime Time elapsed since the last frame.
   * @param {number} cameraRotation The current horizontal rotation (yaw) of the active camera.
   */
  update(deltaTime, cameraRotation) {
    // --- Horizontal Movement Calculation ---
    let moveX = 0;
    let moveZ = 0;

    const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), cameraRotation);
    const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), cameraRotation);

    if (this.keys['KeyW']) { moveX += forward.x; moveZ += forward.z; }
    if (this.keys['KeyS']) { moveX -= forward.x; moveZ -= forward.z; }
    if (this.keys['KeyA']) { moveX -= right.x; moveZ -= right.z; }
    if (this.keys['KeyD']) { moveX += right.x; moveZ += right.z; }

    const moveDirection = new THREE.Vector3(moveX, 0, moveZ);
    if (moveDirection.lengthSq() > 0) moveDirection.normalize();

    let slopeFactor = 1.0;
    if (this.world && this.world.getSlopeFactor && this.isOnGround) {
        slopeFactor = this.world.getSlopeFactor(this.player.position.x, this.player.position.z, moveDirection.x, moveDirection.z);
    }

    this.velocity.x = moveDirection.x * this.moveSpeed * slopeFactor;
    this.velocity.z = moveDirection.z * this.moveSpeed * slopeFactor;

    // --- Vertical Physics ---
    if (!this.isOnGround) {
        this.velocity.y -= this.gravity * deltaTime;
    }

    // Handle jumping
    if (this.keys['Space'] && this.canJump) {
      if (this.isOnGround || this.jumpCount < 3) {
        this.velocity.y = this.jumpForce * (1 + this.jumpCount * 0.2);
        this.jumpCount = this.isOnGround ? 1 : this.jumpCount + 1;
        this.isOnGround = false;
        this.canJump = false;
      }
    }
    if (!this.keys['Space']) this.canJump = true;

    // --- Apply Displacement ---
    this.player.position.x += this.velocity.x * deltaTime;
    this.player.position.y += this.velocity.y * deltaTime;
    this.player.position.z += this.velocity.z * deltaTime;

    // --- Grounding & Clamping (Prevent Sinking) ---
    if (this.world && this.world.getGroundHeight) {
        const h = this.world.getGroundHeight(this.player.position.x, this.player.position.z);
        const playerBase = this.player.position.y - 0.9;
        
        // Use a small epsilon for grounding to prevent flicker/sinking
        const epsilon = 0.05;
        if (playerBase <= h + epsilon) {
            this.player.position.y = h + 0.9;
            this.velocity.y = Math.max(0, this.velocity.y);
            this.isOnGround = true;
            this.jumpCount = 0;
        } else {
            this.isOnGround = false;
        }
    }

    // --- Rotation ---
    if (this.cameraMode === 'third-person' && (this.velocity.x !== 0 || this.velocity.z !== 0)) {
      this.player.rotation.y = Math.atan2(this.velocity.x, this.velocity.z);
    }
  }

  destroy() {
    document.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('keyup', this._onKeyUp);
    // Clean up mobile controls
    if (this.mobileControls) this.mobileControls.destroy();
  }
}

/**
 * ThirdPersonCameraController - Handles third-person camera positioning and rotation
 */
class ThirdPersonCameraController {
  constructor(camera, target, domElement, options = {}) {
    this.camera = camera;
    this.target = target;
    this.domElement = domElement;

    // Configuration
    this.distance = options.distance || 7;
    this.height = options.height || 3;
    this.rotationSpeed = options.rotationSpeed || 0.003;

    // State
    this.rotation = 0;
    this.pitch = 0; // Vertical rotation
    this.isDragging = false;
    this.mousePosition = { x: 0, y: 0 };
    this.enabled = true;

    // Shake State
    this.shakeIntensity = 0;
    this.shakeDuration = 0;
    this.shakeOffset = new THREE.Vector3();

    // Setup mouse controls
    this.setupMouseControls();
  }

  setupMouseControls() {
    this._onMouseDown = (e) => {
      if (!this.enabled) return;
      this.isDragging = true;
      this.mousePosition = { x: e.clientX, y: e.clientY };
    };

    this._onMouseUp = () => {
      this.isDragging = false;
    };

    this._onMouseMove = (e) => {
      if (!this.enabled || !this.isDragging) return;

      const deltaX = e.clientX - this.mousePosition.x;
      const deltaY = e.clientY - this.mousePosition.y;
      
      this.rotation -= deltaX * this.rotationSpeed;
      this.pitch -= deltaY * this.rotationSpeed;
      
      // Looser arcade pitch clamping to allow extreme vertical aiming
      this.pitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.pitch));

      this.mousePosition = { x: e.clientX, y: e.clientY };
    };

    this.domElement.addEventListener('mousedown', this._onMouseDown);
    document.addEventListener('mouseup', this._onMouseUp);
    document.addEventListener('mousemove', this._onMouseMove);

    this._onWheel = (e) => {
      if (!this.enabled) return;
      this.distance += e.deltaY * 0.01;
      // Clamp distance between 3 and 40 for a good arcade range
      this.distance = Math.max(3, Math.min(40, this.distance));
    };
    this.domElement.addEventListener('wheel', this._onWheel);

    // Touch controls for mobile (only if mobile)
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      let touchStart = null;

      this._onTouchStart = (e) => {
        if (!this.enabled || e.touches.length !== 1) return;
        touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        e.preventDefault();
      };

      this._onTouchMove = (e) => {
        if (!this.enabled || !touchStart || e.touches.length !== 1) return;

        const touch = e.touches[0];
        const deltaX = touch.clientX - touchStart.x;
        const deltaY = touch.clientY - touchStart.y;
        
        this.rotation -= deltaX * this.rotationSpeed * 2;
        this.pitch -= deltaY * this.rotationSpeed * 2;
        this.pitch = Math.max(-Math.PI / 3, Math.min(Math.PI / 4, this.pitch));

        touchStart = { x: touch.clientX, y: touch.clientY };
        e.preventDefault();
      };

      this._onTouchEnd = (e) => {
        touchStart = null;
        e.preventDefault();
      };

      this.domElement.addEventListener('touchstart', this._onTouchStart);
      this.domElement.addEventListener('touchmove', this._onTouchMove);
      this.domElement.addEventListener('touchend', this._onTouchEnd);
    }
  }

  enable() {
    this.enabled = true;
  }

  disable() {
    this.enabled = false;
    this.isDragging = false;
  }

  shake(intensity, duration) {
    this.shakeIntensity = intensity;
    this.shakeDuration = duration;
  }

  update(deltaTime = 0.016) {
    if (!this.enabled) return { rotation: 0, pitch: 0 };

    // Update Shake
    if (this.shakeDuration > 0) {
        this.shakeDuration -= deltaTime;
        const currentIntensity = this.shakeIntensity * (this.shakeDuration / 1.0); 
        this.shakeOffset.set(
            (Math.random() - 0.5) * currentIntensity,
            (Math.random() - 0.5) * currentIntensity,
            (Math.random() - 0.5) * currentIntensity
        );
    } else {
        this.shakeOffset.set(0, 0, 0);
    }

    // Calculate camera position with pitch and rotation
    const horizontalDistance = this.distance * Math.cos(this.pitch);
    const verticalDistance = this.distance * Math.sin(this.pitch);

    const offset = new THREE.Vector3(
      Math.sin(this.rotation) * horizontalDistance,
      this.height + verticalDistance,
      Math.cos(this.rotation) * horizontalDistance
    );

    // Position camera
    this.camera.position.copy(this.target.position).add(offset).add(this.shakeOffset);

    // Look at target
    this.camera.lookAt(
      this.target.position.x + this.shakeOffset.x,
      this.target.position.y + 1 + this.shakeOffset.y,
      this.target.position.z + this.shakeOffset.z
    );

    return { rotation: this.rotation, pitch: this.pitch }; // Return rotation and pitch for player aiming
  }

  destroy() {
    this.domElement.removeEventListener('mousedown', this._onMouseDown);
    this.domElement.removeEventListener('wheel', this._onWheel);
    document.removeEventListener('mouseup', this._onMouseUp);
    document.removeEventListener('mousemove', this._onMouseMove);
    if (this._onTouchStart) {
      this.domElement.removeEventListener('touchstart', this._onTouchStart);
      this.domElement.removeEventListener('touchmove', this._onTouchMove);
      this.domElement.removeEventListener('touchend', this._onTouchEnd);
    }
  }
}

/**
 * FirstPersonCameraController - Handles first-person camera controls
 */
class FirstPersonCameraController {
  constructor(camera, player, domElement, options = {}) {
    this.camera = camera;
    this.player = player;
    this.domElement = domElement;

    // Configuration
    this.eyeHeight = options.eyeHeight || 1.6;
    this.mouseSensitivity = options.mouseSensitivity || 0.002;

    // State
    this.enabled = false;
    this.rotationY = 0;
    this.rotationX = 0;

    // Setup mouse controls
    this.setupMouseControls();
  }

  setupMouseControls() {
    // Desktop pointer lock
    this.domElement.addEventListener('click', () => {
      if (this.enabled && document.pointerLockElement !== this.domElement) {
        this.domElement.requestPointerLock();
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.enabled || document.pointerLockElement !== this.domElement) return;

      this.rotationY -= e.movementX * this.mouseSensitivity;
      this.rotationX -= e.movementY * this.mouseSensitivity;

      // Limit vertical rotation
      this.rotationX = Math.max(-Math.PI/2 + 0.1, Math.min(Math.PI/2 - 0.1, this.rotationX));
    });

    // Touch controls for mobile (only if mobile)
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      let touchStart = null;

      // Helper function to check if touch is over mobile UI elements
      const isTouchOverMobileUI = (touch) => {
        const element = document.elementFromPoint(touch.clientX, touch.clientY);
        return element && (
          element.id === 'mobile-game-controls' ||
          element.id === 'virtual-joystick' ||
          element.id === 'virtual-joystick-knob' ||
          element.id === 'jump-button' ||
          element.closest('#mobile-game-controls')
        );
      };

      this.domElement.addEventListener('touchstart', (e) => {
        if (!this.enabled || e.touches.length !== 1) return;

        // Don't handle touch if it's over mobile UI
        if (isTouchOverMobileUI(e.touches[0])) return;

        touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        e.preventDefault();
      });

      this.domElement.addEventListener('touchmove', (e) => {
        if (!this.enabled || !touchStart || e.touches.length !== 1) return;

        // Don't handle touch if it started over mobile UI
        if (isTouchOverMobileUI(e.touches[0])) return;

        const touch = e.touches[0];
        const deltaX = touch.clientX - touchStart.x;
        const deltaY = touch.clientY - touchStart.y;

        this.rotationY -= deltaX * this.mouseSensitivity * 2;
        this.rotationX -= deltaY * this.mouseSensitivity * 2;
        this.rotationX = Math.max(-Math.PI/2 + 0.1, Math.min(Math.PI/2 - 0.1, this.rotationX));

        touchStart = { x: touch.clientX, y: touch.clientY };
        e.preventDefault();
      });

      this.domElement.addEventListener('touchend', (e) => {
        touchStart = null;
        e.preventDefault();
      });
    }
  }

  enable() {
    this.enabled = true;

    // Note: rotationY will be set by setCameraMode before this is called
    this.rotationX = 0;

    // Hide player when in first-person mode
    this.hidePlayer();
  }

  disable() {
    this.enabled = false;

    // Show player when exiting first-person mode
    this.showPlayer();

    if (document.pointerLockElement === this.domElement) {
      document.exitPointerLock();
    }
  }

  hidePlayer() {
    // Store current player model visibility state
    this.originalVisibility = [];
    this.player.traverse(child => {
      if (child.isMesh) {
        this.originalVisibility.push({
          object: child,
          visible: child.visible
        });
        child.visible = false;
      }
    });
  }

  showPlayer() {
    // Restore player model visibility
    if (this.originalVisibility) {
      this.originalVisibility.forEach(item => {
        item.object.visible = item.visible;
      });
      this.originalVisibility = null;
    }
  }

  update() {
    if (!this.enabled) return 0;

    // Set player rotation to match camera's horizontal rotation
    this.player.rotation.y = this.rotationY;

    // Position camera at player eye height
    this.camera.position.x = this.player.position.x;
    this.camera.position.y = this.player.position.y + this.eyeHeight;
    this.camera.position.z = this.player.position.z;

    // Set camera rotation
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.x = this.rotationX;
    this.camera.rotation.y = this.rotationY;

    return this.rotationY;
  }
}

export { PlayerController, ThirdPersonCameraController, FirstPersonCameraController };