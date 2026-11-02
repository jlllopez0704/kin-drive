import { useState } from 'react';

function getInitialLimit() {
  try {
    const saved = Number(localStorage.getItem('kindrive_file_limit'));
    if ([5, 10, 20].includes(saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return 10;
}

export function useDirectoriesState() {
  const [files, setFiles] = useState([]);
  const [folders, setFolders] = useState([]);
  const [currentFolder, setCurrentFolder] = useState('');
  const [filesLoading, setFilesLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [fileSearch, setFileSearch] = useState('');
  const [fileFormat, setFileFormat] = useState('');
  const [fileSizeOrder, setFileSizeOrder] = useState('recent');
  const [filePage, setFilePage] = useState(1);
  const [fileLimit, setFileLimit] = useState(getInitialLimit);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 10, total: 0, totalPages: 0 });
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadConflicts, setUploadConflicts] = useState(null);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteName, setNoteName] = useState('note.txt');
  const [noteContent, setNoteContent] = useState('');
  const [noteFile, setNoteFile] = useState(null);
  const [noteEditing, setNoteEditing] = useState(false);
  const [noteSaving, setNoteSaving] = useState(false);
  const [folderMenu, setFolderMenu] = useState(null);
  const [storageInfo, setStorageInfo] = useState(null);

  return {
    files, setFiles, folders, setFolders, currentFolder, setCurrentFolder,
    filesLoading, setFilesLoading, uploading, setUploading, selectedFiles, setSelectedFiles,
    fileSearch, setFileSearch, fileFormat, setFileFormat, fileSizeOrder, setFileSizeOrder, filePage, setFilePage, fileLimit, setFileLimit, pagination, setPagination,
    uploadProgress, setUploadProgress, uploadConflicts, setUploadConflicts,
    showNoteModal, setShowNoteModal, noteName, setNoteName, noteContent, setNoteContent,
    noteFile, setNoteFile, noteEditing, setNoteEditing, noteSaving, setNoteSaving,
    folderMenu, setFolderMenu, storageInfo, setStorageInfo,
  };
}
