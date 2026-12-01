import { updateProfile, User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import { auth, BOOTSTRAP_ADMIN_EMAIL, db, storage } from '../firebase/firebase';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import {
  AccountProfileStatus,
  AppUser,
  SystemSettings,
  UserProfile,
  UserRole,
  UserStatus,
} from '../types';

export async function logAdminAction(params: {
  action: string;
  targetType: string;
  targetId: string;
  details: string;
}): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.emailVerified) return;

  const cleanTargetId = params.targetId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) || 'global';
  const ref = doc(collection(db, 'adminLogs'));
  try {
    await setDoc(ref, {
      adminUid: current.uid,
      adminEmail: (current.email || 'admin@smartpark.local').slice(0, 160),
      action: params.action.trim().slice(0, 80),
      targetType: params.targetType.trim().slice(0, 60),
      targetId: cleanTargetId,
      details: params.details.trim().slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log fallback if called during non-admin state
  }
}

export async function ensureUserProfile(
  firebaseUser: FirebaseUser,
  extra?: { fullName?: string; phone?: string }
): Promise<AppUser> {
  const path = `users/${firebaseUser.uid}`;
  try {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const profileRef = doc(db, 'userProfiles', firebaseUser.uid);
    const [snap, profileSnap] = await Promise.all([getDoc(userRef), getDoc(profileRef)]);

    const email = (firebaseUser.email || '').trim();
    const isBootstrapAdmin =
      email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
      firebaseUser.emailVerified;

    let appUser: AppUser;

    if (snap.exists()) {
      appUser = { id: snap.id, ...(snap.data() as Omit<AppUser, 'id'>) };
    } else {
      const fullNameRaw = (
        extra?.fullName ||
        firebaseUser.displayName ||
        email.split('@')[0] ||
        'SmartPark Driver'
      ).trim();
      const fullName = fullNameRaw.length >= 2 ? fullNameRaw.slice(0, 120) : 'SmartPark Driver';
      let pendingPhone = '';
      try {
        pendingPhone = sessionStorage.getItem(`smartpark_pending_phone_${firebaseUser.uid}`) || '';
        if (pendingPhone) {
          sessionStorage.removeItem(`smartpark_pending_phone_${firebaseUser.uid}`);
        }
      } catch {
        // ignore storage access issues
      }
      const phoneRaw = (extra?.phone || pendingPhone || 'Not provided').trim();
      const phone = phoneRaw.length >= 3 ? phoneRaw.slice(0, 30) : 'Not provided';

      const payload = {
        uid: firebaseUser.uid,
        fullName,
        email: email || 'user@smartpark.local',
        phone,
        role: (isBootstrapAdmin ? 'admin' : 'user') as UserRole,
        status: 'active' as UserStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(userRef, payload);
      const createdSnap = await getDoc(userRef);
      appUser = createdSnap.exists()
        ? { id: createdSnap.id, ...(createdSnap.data() as Omit<AppUser, 'id'>) }
        : {
            id: firebaseUser.uid,
            uid: payload.uid,
            fullName: payload.fullName,
            email: payload.email,
            phone: payload.phone,
            role: payload.role,
            status: payload.status,
          };
    }

    // Ensure extended userProfiles document exists & update lastLogin
    if (!profileSnap.exists()) {
      const regDate = new Date().toISOString().slice(0, 10);
      await setDoc(profileRef, {
        userId: firebaseUser.uid,
        fullName: appUser.fullName,
        email: appUser.email,
        phoneNumber: appUser.phone,
        profileImage: (firebaseUser.photoURL || '').slice(0, 500),
        gender: 'Prefer not to say',
        dateOfBirth: '',
        address: '',
        city: '',
        country: '',
        postalCode: '',
        accountType: appUser.role,
        accountStatus: appUser.status as AccountProfileStatus,
        registrationDate: regDate,
        lastLogin: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      try {
        await updateDoc(profileRef, {
          lastLogin: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore non-critical lastLogin touch failures
      }
    }

    return appUser;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateOwnProfile(
  uid: string,
  fullName: string,
  phone: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const cleanName = fullName.trim().slice(0, 120);
    const cleanPhone = phone.trim().slice(0, 30);
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      fullName: cleanName,
      phone: cleanPhone,
      updatedAt: serverTimestamp(),
    });
    const profileRef = doc(db, 'userProfiles', uid);
    const profileSnap = await getDoc(profileRef);
    if (profileSnap.exists()) {
      batch.update(profileRef, {
        fullName: cleanName,
        phoneNumber: cleanPhone,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateExtendedUserProfile(
  uid: string,
  data: {
    fullName: string;
    phoneNumber: string;
    profileImage: string;
    gender: UserProfile['gender'];
    dateOfBirth: string;
    address: string;
    city: string;
    country: string;
    postalCode: string;
  }
): Promise<void> {
  const path = `userProfiles/${uid}`;
  try {
    const cleanName = data.fullName.trim().slice(0, 120);
    const cleanPhone = data.phoneNumber.trim().slice(0, 30) || 'Not provided';
    const userRef = doc(db, 'users', uid);
    const profileRef = doc(db, 'userProfiles', uid);
    const [userSnap, profileSnap] = await Promise.all([getDoc(userRef), getDoc(profileRef)]);

    const batch = writeBatch(db);
    if (userSnap.exists()) {
      batch.update(userRef, {
        fullName: cleanName,
        phone: cleanPhone,
        updatedAt: serverTimestamp(),
      });
    }

    if (profileSnap.exists()) {
      batch.update(profileRef, {
        fullName: cleanName,
        phoneNumber: cleanPhone,
        profileImage: data.profileImage.trim().slice(0, 500),
        gender: data.gender,
        dateOfBirth: data.dateOfBirth.trim().slice(0, 20),
        address: data.address.trim().slice(0, 200),
        city: data.city.trim().slice(0, 80),
        country: data.country.trim().slice(0, 80),
        postalCode: data.postalCode.trim().slice(0, 24),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingRole =
        (userSnap.exists() ? (userSnap.data() as AppUser).role : undefined) || 'user';
      const existingEmail =
        (userSnap.exists() ? (userSnap.data() as AppUser).email : undefined) ||
        auth.currentUser?.email ||
        'user@smartpark.local';
      batch.set(profileRef, {
        userId: uid,
        fullName: cleanName,
        email: existingEmail,
        phoneNumber: cleanPhone,
        profileImage: data.profileImage.trim().slice(0, 500),
        gender: data.gender,
        dateOfBirth: data.dateOfBirth.trim().slice(0, 20),
        address: data.address.trim().slice(0, 200),
        city: data.city.trim().slice(0, 80),
        country: data.country.trim().slice(0, 80),
        postalCode: data.postalCode.trim().slice(0, 24),
        accountType: existingRole,
        accountStatus: 'active',
        registrationDate: new Date().toISOString().slice(0, 10),
        lastLogin: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    if (auth.currentUser && auth.currentUser.uid === uid) {
      await updateProfile(auth.currentUser, {
        displayName: cleanName,
        ...(data.profileImage.trim().startsWith('http')
          ? { photoURL: data.profileImage.trim().slice(0, 500) }
          : {}),
      }).catch(() => undefined);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function uploadProfilePicture(uid: string, file: File): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP image file.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Profile image must be 2 MB or smaller.');
  }

  const ext = file.type.split('/')[1] || 'jpg';
  const fileRef = storageRef(storage, `profileImages/${uid}/avatar_${Date.now()}.${ext}`);
  try {
    await uploadBytes(fileRef, file, { contentType: file.type });
    const url = await getDownloadURL(fileRef);
    return url.slice(0, 500);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('storage/unauthorized') || msg.includes('storage/unknown')) {
      throw new Error(
        'Firebase Storage upload was blocked. Enable Firebase Storage in Firebase Console or paste a direct HTTPS avatar URL instead.'
      );
    }
    throw new Error(`Profile picture upload failed: ${msg}`);
  }
}

export async function deactivateOwnProfile(uid: string): Promise<void> {
  const path = `userProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'userProfiles', uid), {
      accountStatus: 'deactivated',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateUser(
  uid: string,
  data: { fullName: string; phone: string; role: UserRole; status: UserStatus }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const cleanName = data.fullName.trim().slice(0, 120);
    const cleanPhone = data.phone.trim().slice(0, 30);
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      fullName: cleanName,
      phone: cleanPhone,
      role: data.role,
      status: data.status,
      updatedAt: serverTimestamp(),
    });

    const profileRef = doc(db, 'userProfiles', uid);
    const profileSnap = await getDoc(profileRef);
    if (profileSnap.exists()) {
      batch.update(profileRef, {
        fullName: cleanName,
        phoneNumber: cleanPhone,
        accountType: data.role,
        accountStatus: data.status,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    await logAdminAction({
      action: 'UPDATE_USER_ACCESS',
      targetType: 'users',
      targetId: uid,
      details: `Set role=${data.role}, status=${data.status} for ${data.fullName}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitContactMessage(params: {
  name: string;
  email: string;
  message: string;
}): Promise<void> {
  const path = 'contactMessages';
  try {
    const ref = doc(collection(db, 'contactMessages'));
    await setDoc(ref, {
      name: params.name.trim().slice(0, 120),
      email: params.email.trim().slice(0, 160),
      message: params.message.trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateSystemSettings(params: {
  siteName: string;
  tagline: string;
  defaultHourlyRate: number;
  trackingMode: 'simulated' | 'hardware';
}): Promise<void> {
  const path = 'systemSettings/global';
  try {
    await setDoc(doc(db, 'systemSettings', 'global'), {
      siteName: params.siteName.trim().slice(0, 120),
      tagline: params.tagline.trim().slice(0, 160),
      defaultHourlyRate: Number(params.defaultHourlyRate),
      trackingMode: params.trackingMode,
      paymentMode: 'simulated',
      updatedAt: serverTimestamp(),
    } satisfies Omit<SystemSettings, 'id'>);
    await logAdminAction({
      action: 'UPDATE_SYSTEM_SETTINGS',
      targetType: 'systemSettings',
      targetId: 'global',
      details: `Updated settings (rate=$${Number(params.defaultHourlyRate).toFixed(2)}, tracking=${params.trackingMode})`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
