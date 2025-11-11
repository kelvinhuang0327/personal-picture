import 'fake-indexeddb/auto';
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { faceStorage } from '../../../../src/modules/face-recognition/indexeddb/faceStorage';
import type { PhotoFace, DetectedFace } from '../../../../src/modules/face-recognition/types';

// Helper: Create a mock detected face
const createMockDetectedFace = (): DetectedFace => ({
  box: {
    x: 100,
    y: 100,
    width: 200,
    height: 200,
  },
  probability: 0.95,
  landmarks: {
    leftEye: [150, 150],
    rightEye: [250, 150],
    nose: [200, 200],
    mouth: [200, 250],
  },
});

// Helper: Create a face data without id and createdAt
const createFaceData = (photoId: string, personId?: string): Omit<PhotoFace, 'id' | 'createdAt'> => ({
  photoId,
  detectedFace: createMockDetectedFace(),
  personId,
});

describe('faceStorage (IndexedDB)', () => {
  beforeAll(async () => {
    await faceStorage.initialize();
  });

  afterEach(async () => {
    await faceStorage.clearAll();
  });

  describe('Face CRUD Operations', () => {
    it('should save a single face', async () => {
      const faceData = createFaceData('photo-1');
      const savedFace = await faceStorage.saveFace(faceData);

      expect(savedFace.id).toBeTruthy();
      expect(savedFace.photoId).toBe('photo-1');
      expect(savedFace.createdAt).toBeTruthy();
      expect(savedFace.detectedFace.box.width).toBe(200);
      expect(savedFace.personId).toBeUndefined();
    });

    it('should save multiple faces in batch', async () => {
      const facesData = [
        createFaceData('photo-1'),
        createFaceData('photo-1'),
        createFaceData('photo-2'),
      ];

      const savedFaces = await faceStorage.saveFaces(facesData);

      expect(savedFaces.length).toBe(3);
      expect(savedFaces[0].id).toBeTruthy();
      expect(savedFaces[1].id).toBeTruthy();
      expect(savedFaces[2].id).toBeTruthy();
      expect(savedFaces[0].id).not.toBe(savedFaces[1].id);
    });

    it('should get faces by photo ID', async () => {
      await faceStorage.saveFace(createFaceData('photo-1'));
      await faceStorage.saveFace(createFaceData('photo-1'));
      await faceStorage.saveFace(createFaceData('photo-2'));

      const facesForPhoto1 = await faceStorage.getFacesByPhotoId('photo-1');
      expect(facesForPhoto1.length).toBe(2);

      const facesForPhoto2 = await faceStorage.getFacesByPhotoId('photo-2');
      expect(facesForPhoto2.length).toBe(1);
    });

    it('should get all faces', async () => {
      await faceStorage.saveFaces([
        createFaceData('photo-1'),
        createFaceData('photo-2'),
        createFaceData('photo-3'),
      ]);

      const allFaces = await faceStorage.getAllFaces();
      expect(allFaces.length).toBe(3);
    });

    it('should get unidentified faces (no personId)', async () => {
      await faceStorage.saveFace(createFaceData('photo-1'));
      await faceStorage.saveFace(createFaceData('photo-2', 'person-1'));
      await faceStorage.saveFace(createFaceData('photo-3'));

      const unidentified = await faceStorage.getUnidentifiedFaces();
      expect(unidentified.length).toBe(2);
      expect(unidentified.every((f) => !f.personId)).toBe(true);
    });

    it('should update face personId', async () => {
      const face = await faceStorage.saveFace(createFaceData('photo-1'));
      expect(face.personId).toBeUndefined();

      await faceStorage.updateFacePersonId(face.id, 'person-123');

      const allFaces = await faceStorage.getAllFaces();
      const updatedFace = allFaces.find((f) => f.id === face.id);
      expect(updatedFace?.personId).toBe('person-123');
    });

    it('should delete a face', async () => {
      const face = await faceStorage.saveFace(createFaceData('photo-1'));
      let allFaces = await faceStorage.getAllFaces();
      expect(allFaces.length).toBe(1);

      await faceStorage.deleteFace(face.id);

      allFaces = await faceStorage.getAllFaces();
      expect(allFaces.length).toBe(0);
    });

    it('should delete all faces for a photo', async () => {
      await faceStorage.saveFaces([
        createFaceData('photo-1'),
        createFaceData('photo-1'),
        createFaceData('photo-2'),
      ]);

      await faceStorage.deleteFacesByPhotoId('photo-1');

      const remainingFaces = await faceStorage.getAllFaces();
      expect(remainingFaces.length).toBe(1);
      expect(remainingFaces[0].photoId).toBe('photo-2');
    });
  });

  describe('Person CRUD Operations', () => {
    it('should create a person without faces', async () => {
      const person = await faceStorage.createPerson('Alice');

      expect(person.id).toBeTruthy();
      expect(person.name).toBe('Alice');
      expect(person.faceIds).toEqual([]);
      expect(person.photoCount).toBe(0);
      expect(person.createdAt).toBeTruthy();
      expect(person.updatedAt).toBeTruthy();
    });

    it('should create a person with initial faces', async () => {
      const face1 = await faceStorage.saveFace(createFaceData('photo-1'));
      const face2 = await faceStorage.saveFace(createFaceData('photo-2'));

      const person = await faceStorage.createPerson('Bob', [face1.id, face2.id]);

      expect(person.faceIds).toEqual([face1.id, face2.id]);
      expect(person.photoCount).toBe(2);

      // Check that faces are updated with personId
      const updatedFace1 = (await faceStorage.getAllFaces()).find((f) => f.id === face1.id);
      expect(updatedFace1?.personId).toBe(person.id);
    });

    it('should get all people', async () => {
      await faceStorage.createPerson('Alice');
      await faceStorage.createPerson('Bob');
      await faceStorage.createPerson('Charlie');

      const people = await faceStorage.getAllPeople();
      expect(people.length).toBe(3);
    });

    it('should get a person by ID', async () => {
      const created = await faceStorage.createPerson('Dave');
      const fetched = await faceStorage.getPerson(created.id);

      expect(fetched).toBeDefined();
      expect(fetched?.name).toBe('Dave');
      expect(fetched?.id).toBe(created.id);
    });

    it('should update a person', async () => {
      const person = await faceStorage.createPerson('Eve');

      // Wait 1ms to ensure different timestamp
      await new Promise((resolve) => setTimeout(resolve, 2));

      const updated = await faceStorage.updatePerson(person.id, {
        name: 'Eve Smith',
      });

      expect(updated.name).toBe('Eve Smith');
      // Check that name was updated successfully
      const fetched = await faceStorage.getPerson(person.id);
      expect(fetched?.name).toBe('Eve Smith');
    });

    it('should delete a person and unlink faces', async () => {
      const face1 = await faceStorage.saveFace(createFaceData('photo-1'));
      const face2 = await faceStorage.saveFace(createFaceData('photo-2'));
      const person = await faceStorage.createPerson('Frank', [face1.id, face2.id]);

      await faceStorage.deletePerson(person.id);

      const people = await faceStorage.getAllPeople();
      expect(people.length).toBe(0);

      // Faces should still exist but personId should be removed
      const faces = await faceStorage.getAllFaces();
      expect(faces.length).toBe(2);
      expect(faces.every((f) => !f.personId)).toBe(true);
    });
  });

  describe('Face-Person Association', () => {
    it('should add face to person', async () => {
      const person = await faceStorage.createPerson('Grace');
      const face = await faceStorage.saveFace(createFaceData('photo-1'));

      await faceStorage.addFaceToPerson(person.id, face.id);

      const updatedPerson = await faceStorage.getPerson(person.id);
      expect(updatedPerson?.faceIds).toContain(face.id);

      const updatedFace = (await faceStorage.getAllFaces()).find((f) => f.id === face.id);
      expect(updatedFace?.personId).toBe(person.id);
    });

    it('should not duplicate face when adding to same person twice', async () => {
      const person = await faceStorage.createPerson('Henry');
      const face = await faceStorage.saveFace(createFaceData('photo-1'));

      await faceStorage.addFaceToPerson(person.id, face.id);
      await faceStorage.addFaceToPerson(person.id, face.id);

      const updatedPerson = await faceStorage.getPerson(person.id);
      expect(updatedPerson?.faceIds.length).toBe(1);
    });

    it('should remove face from person', async () => {
      const face = await faceStorage.saveFace(createFaceData('photo-1'));
      const person = await faceStorage.createPerson('Iris', [face.id]);

      expect((await faceStorage.getPerson(person.id))?.faceIds).toContain(face.id);

      await faceStorage.removeFaceFromPerson(person.id, face.id);

      const updatedPerson = await faceStorage.getPerson(person.id);
      expect(updatedPerson?.faceIds).not.toContain(face.id);

      const updatedFace = (await faceStorage.getAllFaces()).find((f) => f.id === face.id);
      expect(updatedFace?.personId).toBeUndefined();
    });

    it('should get all faces for a person', async () => {
      const face1 = await faceStorage.saveFace(createFaceData('photo-1'));
      const face2 = await faceStorage.saveFace(createFaceData('photo-2'));
      const face3 = await faceStorage.saveFace(createFaceData('photo-3'));
      const person = await faceStorage.createPerson('Jack', [face1.id, face2.id]);

      const personFaces = await faceStorage.getPersonFaces(person.id);
      expect(personFaces.length).toBe(2);
      expect(personFaces.map((f) => f.id).sort()).toEqual([face1.id, face2.id].sort());
    });

    it('should calculate photo count correctly', async () => {
      const face1 = await faceStorage.saveFace(createFaceData('photo-1'));
      const face2 = await faceStorage.saveFace(createFaceData('photo-1')); // Same photo
      const face3 = await faceStorage.saveFace(createFaceData('photo-2'));
      const person = await faceStorage.createPerson('Kate', [face1.id, face2.id, face3.id]);

      expect(person.photoCount).toBe(2); // Only 2 unique photos
    });

    it('should update photo count when adding faces', async () => {
      const person = await faceStorage.createPerson('Leo');
      expect(person.photoCount).toBe(0);

      const face1 = await faceStorage.saveFace(createFaceData('photo-1'));
      await faceStorage.addFaceToPerson(person.id, face1.id);

      const face2 = await faceStorage.saveFace(createFaceData('photo-2'));
      await faceStorage.addFaceToPerson(person.id, face2.id);

      // Re-fetch to verify final state
      const updatedPerson = await faceStorage.getPerson(person.id);
      expect(updatedPerson?.faceIds).toContain(face1.id);
      expect(updatedPerson?.faceIds).toContain(face2.id);
      expect(updatedPerson?.photoCount).toBe(2);
    });

    it('should update photo count when removing faces', async () => {
      const face1 = await faceStorage.saveFace(createFaceData('photo-1'));
      const face2 = await faceStorage.saveFace(createFaceData('photo-2'));
      const person = await faceStorage.createPerson('Mary', [face1.id, face2.id]);

      expect(person.photoCount).toBe(2);

      await faceStorage.removeFaceFromPerson(person.id, face1.id);

      // Re-fetch the person to get updated state
      const updatedPerson = await faceStorage.getPerson(person.id);
      expect(updatedPerson?.faceIds).not.toContain(face1.id);
      expect(updatedPerson?.faceIds).toContain(face2.id);
      expect(updatedPerson?.photoCount).toBe(1);
    });
  });

  describe('Clear Operations', () => {
    it('should clear all data', async () => {
      await faceStorage.saveFace(createFaceData('photo-1'));
      await faceStorage.saveFace(createFaceData('photo-2'));
      await faceStorage.createPerson('Noah');
      await faceStorage.createPerson('Olivia');

      let faces = await faceStorage.getAllFaces();
      let people = await faceStorage.getAllPeople();
      expect(faces.length).toBe(2);
      expect(people.length).toBe(2);

      await faceStorage.clearAll();

      faces = await faceStorage.getAllFaces();
      people = await faceStorage.getAllPeople();
      expect(faces.length).toBe(0);
      expect(people.length).toBe(0);
    });
  });
});
