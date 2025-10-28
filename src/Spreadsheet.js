import React, { useState, useEffect, useCallback, useRef } from 'react';
import Spreadsheet from 'react-spreadsheet';

// Enhanced spreadsheet component with advanced features
const ExcelSpreadsheet = () => {
  // Initial empty data with 25 rows and 15 columns for better Excel compatibility
  // Enhanced with comment support for better user collaboration
  // Creates a standardized grid structure for optimal performance
  const createInitialData = () => {
    return Array(25).fill().map(() => 
      Array(15).fill().map(() => ({ value: '', comment: '' }))
    );
  };
//testign something
  const [data, setData] = useState(createInitialData());
  const [history, setHistory] = useState([createInitialData()]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCells, setSelectedCells] = useState([]);
  const [clipboardData, setClipboardData] = useState(null);
  const [filteredData, setFilteredData] = useState(null);
  const [highlightedRows, setHighlightedRows] = useState(new Set());
  const [lastClickTarget, setLastClickTarget] = useState(null); // Track what was clicked
  const [multiSelectedRows, setMultiSelectedRows] = useState(new Set()); // Track multiple selected rows
  const [multiSelectedColumns, setMultiSelectedColumns] = useState(new Set()); // Track multiple selected columns
  
  // Comment functionality
  const [showCommentModal, setShowCommentModal] = useState(false);
  const [commentCell, setCommentCell] = useState(null); // {row: number, col: number}
  const [commentText, setCommentText] = useState('');
  const [hoveredCell, setHoveredCell] = useState(null);
  
  // Use refs to store current values without causing re-renders
  const spreadsheetRef = useRef(null);
  const dataRef = useRef(data);
  const historyRef = useRef(history);
  const historyIndexRef = useRef(historyIndex);

  // Update refs when state changes
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  useEffect(() => {
    historyIndexRef.current = historyIndex;
  }, [historyIndex]);

  // Apply visual styling for multi-selected rows and columns
  useEffect(() => {
    const applyMultiSelectionStyles = () => {
      // Remove previous multi-selection styles
      document.querySelectorAll('.multi-selected-row, .multi-selected-column').forEach(el => {
        el.classList.remove('multi-selected-row', 'multi-selected-column');
        el.style.backgroundColor = '';
        el.style.borderLeft = '';
        el.style.borderTop = '';
      });

      // Apply row selection styles only if there are selected rows
      if (multiSelectedRows.size > 0) {
        multiSelectedRows.forEach(rowIndex => {
          const rowElements = document.querySelectorAll(`tr:nth-child(${rowIndex + 2})`); // +2 because of header row
          rowElements.forEach(row => {
            row.classList.add('multi-selected-row');
            row.style.backgroundColor = '#e3f2fd';
            row.style.borderLeft = '4px solid #2196f3';
          });
        });
      }

      // Apply column selection styles only if there are selected columns
      if (multiSelectedColumns.size > 0) {
        multiSelectedColumns.forEach(colIndex => {
          const colElements = document.querySelectorAll(`td:nth-child(${colIndex + 2}), th:nth-child(${colIndex + 2})`); // +2 because of row header
          colElements.forEach(col => {
            col.classList.add('multi-selected-column');
            col.style.backgroundColor = '#e3f2fd';
            col.style.borderLeft = '4px solid #2196f3';
          });
        });
      }
    };

    // Apply styles after a short delay to ensure DOM is updated
    const timeoutId = setTimeout(applyMultiSelectionStyles, 100);
    return () => clearTimeout(timeoutId);
  }, [multiSelectedRows, multiSelectedColumns]);

  // Column labels (A, B, C, etc.) - Extended to support more columns
  const columnLabels = Array.from({ length: 15 }, (_, i) => {
    if (i < 26) {
      return String.fromCharCode(65 + i);
    } else {
      const firstChar = String.fromCharCode(65 + Math.floor((i - 26) / 26));
      const secondChar = String.fromCharCode(65 + ((i - 26) % 26));
      return firstChar + secondChar;
    }
  });

  // Row labels (1, 2, 3, etc.)
  const rowLabels = Array.from({ length: 25 }, (_, i) => (i + 1).toString());

  // Handle data changes - stable function using refs
  const handleDataChange = useCallback((newData) => {
    // Only update if data actually changed
    const currentData = dataRef.current;
    if (JSON.stringify(currentData) === JSON.stringify(newData)) {
      return;
    }
    
    setData(newData);
    
    // Add to history using refs to avoid dependencies
    const currentHistory = historyRef.current;
    const currentIndex = historyIndexRef.current;
    const newHistory = currentHistory.slice(0, currentIndex + 1);
    newHistory.push(JSON.parse(JSON.stringify(newData)));
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, []);

  // Undo functionality - using refs for stability
  const undo = useCallback(() => {
    const currentHistory = historyRef.current;
    const currentIndex = historyIndexRef.current;
    if (currentIndex > 0) {
      const newIndex = currentIndex - 1;
      setHistoryIndex(newIndex);
      setData(JSON.parse(JSON.stringify(currentHistory[newIndex])));
    }
  }, []);

  // Redo functionality - using refs for stability
  const redo = useCallback(() => {
    const currentHistory = historyRef.current;
    const currentIndex = historyIndexRef.current;
    if (currentIndex < currentHistory.length - 1) {
      const newIndex = currentIndex + 1;
      setHistoryIndex(newIndex);
      setData(JSON.parse(JSON.stringify(currentHistory[newIndex])));
    }
  }, []);

  // Enhanced copy functionality - works with selected cells and multiple rows/columns
  const copySelectedData = useCallback(async () => {
    try {
      const currentData = dataRef.current;
      let textData = [];
      
      console.log('Button copy - Selection state:', selectedCells);
      console.log('Button copy - Last click target:', lastClickTarget);
      console.log('Button copy - Multi selected rows:', multiSelectedRows);
      console.log('Button copy - Multi selected columns:', multiSelectedColumns);
      
      // Check for multi-row selection first
      if (multiSelectedRows.size > 0) {
        const sortedRows = Array.from(multiSelectedRows).sort((a, b) => a - b);
        console.log(`Button copy - Multiple rows selected: ${sortedRows.map(r => r + 1).join(', ')}`);
        
        sortedRows.forEach(rowIndex => {
          const rowData = [];
          for (let col = 0; col < (currentData[0]?.length || 15); col++) {
            const cellValue = currentData[rowIndex]?.[col]?.value || '';
            const escapedValue = cellValue.includes(',') || cellValue.includes('"') 
              ? `"${cellValue.replace(/"/g, '""')}"` 
              : cellValue;
            rowData.push(escapedValue);
          }
          textData.push(rowData.join('\t'));
        });
      }
      // Check for multi-column selection
      else if (multiSelectedColumns.size > 0) {
        const sortedCols = Array.from(multiSelectedColumns).sort((a, b) => a - b);
        console.log(`Button copy - Multiple columns selected: ${sortedCols.map(c => columnLabels[c]).join(', ')}`);
        
        for (let row = 0; row < currentData.length; row++) {
          const rowData = [];
          sortedCols.forEach(colIndex => {
            const cellValue = currentData[row]?.[colIndex]?.value || '';
            const escapedValue = cellValue.includes(',') || cellValue.includes('"') 
              ? `"${cellValue.replace(/"/g, '""')}"` 
              : cellValue;
            rowData.push(escapedValue);
          });
          textData.push(rowData.join('\t'));
        }
      }
      // If there are selected cells, copy only those
      else if (selectedCells && (selectedCells.length > 0 || (selectedCells.start !== undefined && selectedCells.end !== undefined))) {
        let minRow, maxRow, minCol, maxCol;
        
        // Handle different selection formats using click tracking
        if (selectedCells.start !== undefined && selectedCells.end !== undefined) {
          if (lastClickTarget?.type === 'column') {
            // Column selection - copy entire column
            const colIndex = columnLabels.indexOf(lastClickTarget.value);
            minRow = 0;
            maxRow = currentData.length - 1;
            minCol = colIndex;
            maxCol = colIndex;
            console.log(`Button copy - Column selection: column ${lastClickTarget.value} (index ${colIndex}), all rows`);
          } else {
            // Row selection (default)
            minRow = Math.min(selectedCells.start, selectedCells.end);
            maxRow = Math.max(selectedCells.start, selectedCells.end);
            minCol = 0;
            maxCol = currentData[0]?.length - 1 || 14;
            console.log(`Button copy - Row selection: rows ${minRow + 1}-${maxRow + 1}, all columns`);
          }
        } else if (Array.isArray(selectedCells) && selectedCells.length > 0) {
          // Handle cell array format [{ row: 0, col: 1 }, ...]
          minRow = Math.min(...selectedCells.map(cell => cell.row));
          maxRow = Math.max(...selectedCells.map(cell => cell.row));
          minCol = Math.min(...selectedCells.map(cell => cell.col));
          maxCol = Math.max(...selectedCells.map(cell => cell.col));
          console.log(`Button copy - Cell selection: rows ${minRow + 1}-${maxRow + 1}, columns ${minCol + 1}-${maxCol + 1}`);
        } else {
          console.log('Button copy - Unknown selection format, not copying');
          alert('Please select some cells first before copying.');
          return;
        }
        
        // Copy the rectangular region
        for (let row = minRow; row <= maxRow; row++) {
          const rowData = [];
          for (let col = minCol; col <= maxCol; col++) {
            const cellValue = currentData[row]?.[col]?.value || '';
            const escapedValue = cellValue.includes(',') || cellValue.includes('"') 
              ? `"${cellValue.replace(/"/g, '""')}"` 
              : cellValue;
            rowData.push(escapedValue);
          }
          textData.push(rowData.join('\t'));
        }
      } else {
        console.log('Button copy - No cells selected, not copying anything');
        alert('Please select some cells first before copying.');
        return;
      }
      
      const clipboardText = textData.join('\n');
      
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(clipboardText);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = clipboardText;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      
      setClipboardData(clipboardText);
      console.log('Button copy - Selected data copied to clipboard');
      
      // Clear visual selections after copying
      setMultiSelectedRows(new Set());
      setMultiSelectedColumns(new Set());
      
      const copyButton = document.querySelector('#copy-all-btn');
      if (copyButton) {
        const originalText = copyButton.textContent;
        copyButton.textContent = '✓ Copied!';
        copyButton.style.backgroundColor = '#10b981';
        setTimeout(() => {
          copyButton.textContent = originalText;
          copyButton.style.backgroundColor = '';
        }, 2000);
      }
    } catch (error) {
      console.error('Failed to copy data:', error);
      alert('Failed to copy data to clipboard. Please try selecting the data manually and using Ctrl+C.');
    }
  }, [selectedCells, lastClickTarget, multiSelectedRows, multiSelectedColumns]);

  // Keyboard shortcuts - using refs to avoid re-renders
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey) {
        if (event.key === 'z' && !event.shiftKey) {
          event.preventDefault();
          // Use refs directly to avoid stale closures
          const currentHistory = historyRef.current;
          const currentIndex = historyIndexRef.current;
          if (currentIndex > 0) {
            const newIndex = currentIndex - 1;
            setHistoryIndex(newIndex);
            setData(JSON.parse(JSON.stringify(currentHistory[newIndex])));
          }
        } else if (event.key === 'y' || (event.key === 'z' && event.shiftKey)) {
          event.preventDefault();
          // Use refs directly to avoid stale closures
          const currentHistory = historyRef.current;
          const currentIndex = historyIndexRef.current;
          if (currentIndex < currentHistory.length - 1) {
            const newIndex = currentIndex + 1;
            setHistoryIndex(newIndex);
            setData(JSON.parse(JSON.stringify(currentHistory[newIndex])));
          }
        } else if (event.key === 'c') {
          event.preventDefault();
          // Copy selected data using refs - respects selection
          copySelectedDataToClipboard();
        }
      }
    };

    const handlePasteEvent = async (event) => {
      event.preventDefault();
      
      try {
        let clipboardData;
        
        if (event.clipboardData) {
          clipboardData = event.clipboardData.getData('text/plain');
        } else {
          clipboardData = await navigator.clipboard.readText();
        }
        
        if (clipboardData) {
          const rows = clipboardData.split(/\r?\n/).filter(row => row.length > 0);
          const parsedData = rows.map(row => {
            const cells = row.includes('\t') ? row.split('\t') : row.split(',');
            return cells.map(cell => ({ 
              value: cell.replace(/^"|"$/g, '').trim()
            }));
          });

          const currentData = dataRef.current;
          const newData = JSON.parse(JSON.stringify(currentData));
          
          // Determine paste location based on selection
          let startRow = 0;
          let startCol = 0;
          
          if (selectedCells && selectedCells.length > 0) {
            // Use the first selected cell as the paste location
            startRow = selectedCells[0].row;
            startCol = selectedCells[0].col;
          }

          parsedData.forEach((row, rowIndex) => {
            const targetRowIndex = startRow + rowIndex;
            if (targetRowIndex < newData.length) {
              row.forEach((cell, colIndex) => {
                const targetColIndex = startCol + colIndex;
                if (targetColIndex < newData[targetRowIndex].length) {
                  newData[targetRowIndex][targetColIndex] = cell;
                }
              });
            }
          });

          // Use refs and update functions directly
          const currentHistory = historyRef.current;
          const currentIndex = historyIndexRef.current;
          const newHistory = currentHistory.slice(0, currentIndex + 1);
          newHistory.push(JSON.parse(JSON.stringify(newData)));
          
          setData(newData);
          setHistory(newHistory);
          setHistoryIndex(newHistory.length - 1);
          console.log('Data pasted successfully');
        }
      } catch (error) {
        console.error('Error pasting data:', error);
        alert('Error pasting data. Please try again or check your clipboard content.');
      }
    };

    // Helper function to copy selected data
    const copySelectedDataToClipboard = async () => {
      try {
        const currentData = dataRef.current;
        let textData = [];
        
        console.log('Selection state:', selectedCells);
        console.log('Ctrl+C - Last click target:', lastClickTarget);
        console.log('Ctrl+C - Multi selected rows:', multiSelectedRows);
        console.log('Ctrl+C - Multi selected columns:', multiSelectedColumns);
        
        // Check for multi-row selection first
        if (multiSelectedRows.size > 0) {
          const sortedRows = Array.from(multiSelectedRows).sort((a, b) => a - b);
          console.log(`Ctrl+C - Multiple rows selected: ${sortedRows.map(r => r + 1).join(', ')}`);
          
          sortedRows.forEach(rowIndex => {
            const rowData = [];
            for (let col = 0; col < (currentData[0]?.length || 15); col++) {
              const cellValue = currentData[rowIndex]?.[col]?.value || '';
              const escapedValue = cellValue.includes(',') || cellValue.includes('"') 
                ? `"${cellValue.replace(/"/g, '""')}"` 
                : cellValue;
              rowData.push(escapedValue);
            }
            textData.push(rowData.join('\t'));
          });
        }
        // Check for multi-column selection
        else if (multiSelectedColumns.size > 0) {
          const sortedCols = Array.from(multiSelectedColumns).sort((a, b) => a - b);
          console.log(`Ctrl+C - Multiple columns selected: ${sortedCols.map(c => columnLabels[c]).join(', ')}`);
          
          for (let row = 0; row < currentData.length; row++) {
            const rowData = [];
            sortedCols.forEach(colIndex => {
              const cellValue = currentData[row]?.[colIndex]?.value || '';
              const escapedValue = cellValue.includes(',') || cellValue.includes('"') 
                ? `"${cellValue.replace(/"/g, '""')}"` 
                : cellValue;
              rowData.push(escapedValue);
            });
            textData.push(rowData.join('\t'));
          }
        }
        // If there are selected cells, copy only those
        else if (selectedCells && (selectedCells.length > 0 || (selectedCells.start !== undefined && selectedCells.end !== undefined))) {
          let minRow, maxRow, minCol, maxCol;
          
          // Handle different selection formats using click tracking
          if (selectedCells.start !== undefined && selectedCells.end !== undefined) {
            if (lastClickTarget?.type === 'column') {
              // Column selection - copy entire column
              const colIndex = columnLabels.indexOf(lastClickTarget.value);
              minRow = 0;
              maxRow = currentData.length - 1;
              minCol = colIndex;
              maxCol = colIndex;
              console.log(`Ctrl+C - Column selection: column ${lastClickTarget.value} (index ${colIndex}), all rows`);
            } else {
              // Row selection (default)
              minRow = Math.min(selectedCells.start, selectedCells.end);
              maxRow = Math.max(selectedCells.start, selectedCells.end);
              minCol = 0;
              maxCol = currentData[0]?.length - 1 || 14;
              console.log(`Ctrl+C - Row selection: rows ${minRow + 1}-${maxRow + 1}, all columns`);
            }
          } else if (Array.isArray(selectedCells) && selectedCells.length > 0) {
            // Handle cell array format [{ row: 0, col: 1 }, ...]
            minRow = Math.min(...selectedCells.map(cell => cell.row));
            maxRow = Math.max(...selectedCells.map(cell => cell.row));
            minCol = Math.min(...selectedCells.map(cell => cell.col));
            maxCol = Math.max(...selectedCells.map(cell => cell.col));
            console.log(`Ctrl+C - Cell selection: rows ${minRow + 1}-${maxRow + 1}, columns ${minCol + 1}-${maxCol + 1}`);
          } else {
            console.log('Ctrl+C - Unknown selection format - NOT copying anything');
            return;
          }
          
          // Copy the rectangular region
          for (let row = minRow; row <= maxRow; row++) {
            const rowData = [];
            for (let col = minCol; col <= maxCol; col++) {
              const cellValue = currentData[row]?.[col]?.value || '';
              const escapedValue = cellValue.includes(',') || cellValue.includes('"') 
                ? `"${cellValue.replace(/"/g, '""')}"` 
                : cellValue;
              rowData.push(escapedValue);
            }
            textData.push(rowData.join('\t'));
          }
        } else {
          console.log('Ctrl+C - No cells selected - NOT copying anything');
          // Don't copy anything if no selection
          return;
        }
        
        const clipboardText = textData.join('\n');
        
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(clipboardText);
        } else {
          const textArea = document.createElement('textarea');
          textArea.value = clipboardText;
          textArea.style.position = 'fixed';
          textArea.style.left = '-999999px';
          textArea.style.top = '-999999px';
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();
          document.execCommand('copy');
          document.body.removeChild(textArea);
        }
        
        setClipboardData(clipboardText);
        console.log('Selected data copied to clipboard');
        
        // Clear visual selections after copying
        setMultiSelectedRows(new Set());
        setMultiSelectedColumns(new Set());
        
        // Visual feedback
        const copyButton = document.querySelector('#copy-all-btn');
        if (copyButton) {
          const originalText = copyButton.textContent;
          copyButton.textContent = '✓ Copied!';
          copyButton.style.backgroundColor = '#10b981';
          setTimeout(() => {
            copyButton.textContent = originalText;
            copyButton.style.backgroundColor = '';
          }, 2000);
        }
      } catch (error) {
        console.error('Failed to copy data:', error);
        alert('Failed to copy data to clipboard. Please try selecting the data manually and using Ctrl+C.');
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('paste', handlePasteEvent);
    
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('paste', handlePasteEvent);
    };
  }, [selectedCells, lastClickTarget, multiSelectedRows, multiSelectedColumns]); // Include all selection states to update copy functionality

  // Simple comment indicators effect - add visual styling to cells with comments
  useEffect(() => {
    const addCommentStyles = () => {
      // Add custom CSS for cells with comments
      const style = document.createElement('style');
      style.id = 'comment-styles';
      
      let cssRules = '';
      data.forEach((row, rowIndex) => {
        row.forEach((cell, colIndex) => {
          if (cell.comment && cell.comment.trim()) {
            // Create CSS rule for each cell with a comment
            cssRules += `
              table tr:nth-child(${rowIndex + 2}) td:nth-child(${colIndex + 2})::after {
                content: '';
                position: absolute;
                top: 2px;
                right: 2px;
                width: 0;
                height: 0;
                border-style: solid;
                border-width: 0 8px 8px 0;
                border-color: transparent #ff6b35 transparent transparent;
                pointer-events: none;
              }
              table tr:nth-child(${rowIndex + 2}) td:nth-child(${colIndex + 2}) {
                position: relative;
              }
            `;
          }
        });
      });
      
      style.innerHTML = cssRules;
      
      // Remove existing comment styles
      const existingStyle = document.getElementById('comment-styles');
      if (existingStyle) {
        existingStyle.remove();
      }
      
      // Add new styles
      document.head.appendChild(style);
    };

    // Apply comment styles after a short delay to ensure DOM is updated
    const timeoutId = setTimeout(addCommentStyles, 100);
    
    return () => {
      clearTimeout(timeoutId);
      // Cleanup styles on unmount
      const existingStyle = document.getElementById('comment-styles');
      if (existingStyle) {
        existingStyle.remove();
      }
    };
  }, [data]);

  // Enhanced search functionality - filter and show only matching rows
  const handleSearch = useCallback(() => {
    if (!searchTerm.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      setFilteredData(null);
      setHighlightedRows(new Set());
      return;
    }

    setIsSearching(true);
    const results = [];
    const searchLower = searchTerm.toLowerCase();
    const currentData = dataRef.current;
    const rowsWithMatches = new Set();
    const filteredRows = [];

    // Find all matching cells and track rows
    currentData.forEach((row, rowIndex) => {
      let hasMatch = false;
      row.forEach((cell, colIndex) => {
        const cellValue = cell.value?.toString() || '';
        if (cellValue.toLowerCase().includes(searchLower)) {
          hasMatch = true;
          rowsWithMatches.add(rowIndex);
          results.push({
            row: rowIndex,
            col: colIndex,
            value: cellValue,
            position: `${columnLabels[colIndex]}${rowIndex + 1}`,
            rowLabel: rowIndex + 1,
            colLabel: columnLabels[colIndex]
          });
        }
      });
      
      // If this row has matches, include it in filtered data
      if (hasMatch) {
        filteredRows.push(row);
      }
    });

    // Sort results by row first, then by column
    results.sort((a, b) => {
      if (a.row !== b.row) return a.row - b.row;
      return a.col - b.col;
    });

    setSearchResults(results);
    setHighlightedRows(rowsWithMatches);
    
    // Create filtered data showing only matching rows
    if (filteredRows.length > 0) {
      setFilteredData(filteredRows);
    } else {
      setFilteredData([]); // Empty array to show no results
    }
    
    console.log(`Search found ${results.length} matches in ${rowsWithMatches.size} rows`);
  }, [searchTerm, columnLabels]);

  // Clear search
  const clearSearch = useCallback(() => {
    setSearchTerm('');
    setSearchResults([]);
    setIsSearching(false);
    setFilteredData(null);
    setHighlightedRows(new Set());
  }, []);

  // Add more rows
  const addRows = useCallback((count = 10) => {
    const currentData = dataRef.current;
    const newRows = Array(count).fill().map(() => 
      Array(currentData[0]?.length || 15).fill().map(() => ({ value: '' }))
    );
    const newData = [...currentData, ...newRows];
    
    // Update state and history directly using refs
    setData(newData);
    const currentHistory = historyRef.current;
    const currentIndex = historyIndexRef.current;
    const newHistory = currentHistory.slice(0, currentIndex + 1);
    newHistory.push(JSON.parse(JSON.stringify(newData)));
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, []);

  // Add more columns
  const addColumns = useCallback((count = 5) => {
    const currentData = dataRef.current;
    const newData = currentData.map(row => [
      ...row,
      ...Array(count).fill().map(() => ({ value: '' }))
    ]);
    
    // Update state and history directly using refs
    setData(newData);
    const currentHistory = historyRef.current;
    const currentIndex = historyIndexRef.current;
    const newHistory = currentHistory.slice(0, currentIndex + 1);
    newHistory.push(JSON.parse(JSON.stringify(newData)));
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, []);

  // Clear all data
  const clearAllData = useCallback(() => {
    if (window.confirm('Are you sure you want to clear all data? This action cannot be undone.')) {
      const clearedData = createInitialData();
      
      // Update state and history directly using refs
      setData(clearedData);
      const currentHistory = historyRef.current;
      const currentIndex = historyIndexRef.current;
      const newHistory = currentHistory.slice(0, currentIndex + 1);
      newHistory.push(JSON.parse(JSON.stringify(clearedData)));
      setHistory(newHistory);
      setHistoryIndex(newHistory.length - 1);
    }
  }, []);

  // Comment management functions
  const openCommentModal = useCallback((row, col) => {
    const currentData = dataRef.current;
    const existingComment = currentData[row]?.[col]?.comment || '';
    setCommentCell({ row, col });
    setCommentText(existingComment);
    setShowCommentModal(true);
  }, []);

  const saveComment = useCallback(() => {
    if (!commentCell) return;
    
    const { row, col } = commentCell;
    const currentData = dataRef.current;
    const newData = JSON.parse(JSON.stringify(currentData));
    
    if (newData[row] && newData[row][col]) {
      newData[row][col].comment = commentText.trim();
    }
    
    // Update state and history
    setData(newData);
    const currentHistory = historyRef.current;
    const currentIndex = historyIndexRef.current;
    const newHistory = currentHistory.slice(0, currentIndex + 1);
    newHistory.push(JSON.parse(JSON.stringify(newData)));
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    
    // Close modal
    setShowCommentModal(false);
    setCommentCell(null);
    setCommentText('');
  }, [commentCell, commentText]);

  const deleteComment = useCallback(() => {
    if (!commentCell) return;
    
    const { row, col } = commentCell;
    const currentData = dataRef.current;
    const newData = JSON.parse(JSON.stringify(currentData));
    
    if (newData[row] && newData[row][col]) {
      newData[row][col].comment = '';
    }
    
    // Update state and history
    setData(newData);
    const currentHistory = historyRef.current;
    const currentIndex = historyIndexRef.current;
    const newHistory = currentHistory.slice(0, currentIndex + 1);
    newHistory.push(JSON.parse(JSON.stringify(newData)));
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    
    // Close modal
    setShowCommentModal(false);
    setCommentCell(null);
    setCommentText('');
  }, [commentCell]);

  const cancelComment = useCallback(() => {
    setShowCommentModal(false);
    setCommentCell(null);
    setCommentText('');
  }, []);

  // Export data as CSV
  const exportToCSV = useCallback(() => {
    const currentData = dataRef.current;
    const csvContent = currentData.map(row => 
      row.map(cell => {
        const value = cell.value || '';
        return value.includes(',') ? `"${value.replace(/"/g, '""')}"` : value;
      }).join(',')
    ).join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'spreadsheet-data.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  return (
    <div className="p-4 max-w-full overflow-auto bg-white min-h-screen">
      {/* Add styles for multi-selection highlighting and comments */}
      <style jsx>{`
        .multi-selected-row {
          background-color: #e3f2fd !important;
          border-left: 4px solid #2196f3 !important;
        }
        .multi-selected-column {
          background-color: #e3f2fd !important;
          border-left: 4px solid #2196f3 !important;
        }
        .multi-selected-row th,
        .multi-selected-row td {
          background-color: #e3f2fd !important;
        }
        .multi-selected-column th,
        .multi-selected-column td {
          background-color: #e3f2fd !important;
        }

        .comment-tooltip {
          position: absolute;
          background-color: #fffbf0;
          border: 1px solid #d69e2e;
          border-radius: 4px;
          padding: 8px;
          font-size: 12px;
          max-width: 200px;
          z-index: 1000;
          box-shadow: 0 2px 8px rgba(0,0,0,0.15);
          word-wrap: break-word;
        }
        .comment-modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background-color: rgba(0, 0, 0, 0.5);
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 2000;
        }
        .comment-modal {
          background: white;
          border-radius: 8px;
          padding: 24px;
          min-width: 400px;
          max-width: 500px;
          box-shadow: 0 10px 25px rgba(0,0,0,0.25);
        }
      `}</style>
      
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-4xl font-bold text-gray-800 mb-2">Spreadsheet</h1>
        
        
        {/* Control Panel */}
        <div className="flex flex-wrap gap-3 mb-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200">
          {/* Undo/Redo Buttons */}
          <div className="flex gap-2">
            <button
              onClick={undo}
              disabled={historyIndex <= 0}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors duration-200 flex items-center gap-2"
              title="Undo (Ctrl+Z)"
            >
              <span>↶</span> Undo
            </button>
            <button
              onClick={redo}
              disabled={historyIndex >= history.length - 1}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors duration-200 flex items-center gap-2"
              title="Redo (Ctrl+Y)"
            >
              <span>↷</span> Redo
            </button>
          </div>

          {/* Search */}
          <div className="flex gap-2 items-center">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search in spreadsheet..."
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              onClick={handleSearch}
              className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors duration-200 flex items-center gap-2"
            >
              🔍 Search
            </button>
            {isSearching && (
              <button
                onClick={clearSearch}
                className="px-3 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors duration-200"
              >
                Clear
              </button>
            )}
          </div>

          {/* Copy/Export/Comment Buttons */}
          <div className="flex gap-2">
            <button
              id="copy-all-btn"
              onClick={() => copySelectedData()}
              className="px-4 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition-colors duration-200 flex items-center gap-2"
              title="Copy selected data to clipboard (Ctrl+C)"
            >
              📋 Copy Selected
            </button>
            <button
              onClick={exportToCSV}
              className="px-4 py-2 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 transition-colors duration-200 flex items-center gap-2"
            >
              💾 Export CSV
            </button>
            <button
              onClick={() => {
                if (selectedCells && selectedCells.length > 0) {
                  const firstCell = selectedCells[0];
                  openCommentModal(firstCell.row, firstCell.col);
                } else {
                  alert('Please select a cell first to add a comment.');
                }
              }}
              className="px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 transition-colors duration-200 flex items-center gap-2"
              title="Add comment to selected cell"
            >
              💬 Add Comment
            </button>
          </div>

          {/* Add Rows/Columns */}
          <div className="flex gap-2">
            <button
              onClick={() => addRows(10)}
              className="px-3 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors duration-200"
            >
              + 10 Rows
            </button>
            <button
              onClick={() => addColumns(5)}
              className="px-3 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors duration-200"
            >
              + 5 Columns
            </button>
          </div>

          {/* Clear Data */}
          <button
            onClick={clearAllData}
            className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200"
          >
            🗑️ Clear All
          </button>
          
          {/* Clear Selections */}
          {(multiSelectedRows.size > 0 || multiSelectedColumns.size > 0) && (
            <button
              onClick={() => {
                setMultiSelectedRows(new Set());
                setMultiSelectedColumns(new Set());
                console.log('Cleared all multi-selections');
              }}
              className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors duration-200"
            >
              🚫 Clear Selections
            </button>
          )}
        </div>

        {/* Search Results */}
        {isSearching && (
          <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-lg">
                Search Results for "{searchTerm}" ({searchResults.length} matches in {highlightedRows.size} rows)
              </h3>
              <button
                onClick={clearSearch}
                className="px-3 py-1 bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors duration-200"
              >
                Show All Rows
              </button>
            </div>
            {searchResults.length > 0 ? (
              <div className="text-sm text-gray-700">
                <p className="mb-2">Showing only rows with matching data in the spreadsheet below.</p>
                <p className="text-xs text-gray-500">
                  Found matches in rows: {Array.from(highlightedRows).map(row => row + 1).sort((a, b) => a - b).join(', ')}
                </p>
              </div>
            ) : (
              <p className="text-gray-600">No results found.</p>
            )}
          </div>
        )}

        {/* Instructions */}
        <div className="text-sm text-gray-700 mb-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
          <p className="font-semibold mb-2">📋 Instructions:</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <ul className="list-disc list-inside space-y-1">
              <li>Use <kbd>Ctrl+Z</kbd> to undo, <kbd>Ctrl+Y</kbd> to redo</li>
              <li>Use <kbd>Ctrl+C</kbd> to copy, <kbd>Ctrl+V</kbd> to paste</li>
              <li>Use <kbd>Ctrl+Click</kbd> on row/column headers for multi-selection</li>
              <li>Copy/paste directly from/to Excel seamlessly</li>
            </ul>
            <ul className="list-disc list-inside space-y-1">
              <li>Search function finds all matching values</li>
              <li>Export data as CSV file for Excel import</li>
              <li>Add rows/columns dynamically as needed</li>
              <li>💬 Add comments to cells - hover to view, orange triangle indicates comment</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Spreadsheet Container */}
      <div 
        className="border-2 border-gray-300 rounded-lg overflow-auto shadow-lg bg-white" 
        style={{ maxHeight: '65vh', minHeight: '500px' }}
        onClick={(e) => {
          // Track what was clicked to help determine selection type
          const target = e.target;
          console.log('Click event:', { 
            target: target.tagName, 
            textContent: target.textContent, 
            ctrlKey: e.ctrlKey,
            metaKey: e.metaKey 
          });
          
          if (target.tagName === 'TH') {
            // Check if it's a row header or column header
            const isRowHeader = target.textContent && /^\d+$/.test(target.textContent.trim());
            const isColumnHeader = target.textContent && /^[A-Z]+$/.test(target.textContent.trim());
            
            if (isRowHeader) {
              e.preventDefault(); // Prevent default selection behavior
              const rowIndex = parseInt(target.textContent.trim()) - 1;
              
              if (e.ctrlKey || e.metaKey) {
                console.log('Ctrl+click on row', rowIndex + 1);
                // Ctrl+click for multiple row selection
                setMultiSelectedColumns(new Set()); // Clear column selections
                
                // If we currently have a single row selected (not multi), add it to multi-selection first
                if (multiSelectedRows.size === 0 && lastClickTarget?.type === 'row' && 
                    selectedCells && selectedCells.start !== undefined && selectedCells.end !== undefined) {
                  const currentSingleRow = Math.min(selectedCells.start, selectedCells.end);
                  setMultiSelectedRows(prev => {
                    const newSet = new Set([currentSingleRow]); // Start with currently selected row
                    if (newSet.has(rowIndex)) {
                      newSet.delete(rowIndex);
                      console.log('Deselected row', rowIndex + 1);
                    } else {
                      newSet.add(rowIndex);
                      console.log('Selected row', rowIndex + 1);
                    }
                    console.log('Multi-row selection updated:', Array.from(newSet).map(r => r + 1));
                    return newSet;
                  });
                } else {
                  // Normal multi-selection toggle
                  setMultiSelectedRows(prev => {
                    const newSet = new Set(prev);
                    if (newSet.has(rowIndex)) {
                      newSet.delete(rowIndex);
                      console.log('Deselected row', rowIndex + 1);
                    } else {
                      newSet.add(rowIndex);
                      console.log('Selected row', rowIndex + 1);
                    }
                    console.log('Multi-row selection updated:', Array.from(newSet).map(r => r + 1));
                    return newSet;
                  });
                }
              } else {
                console.log('Regular click on row', rowIndex + 1);
                // Regular click - clear multi-selections and set single selection
                setMultiSelectedRows(new Set());
                setMultiSelectedColumns(new Set());
              }
              
              setLastClickTarget({ type: 'row', value: rowIndex });
              console.log('Clicked on row header:', target.textContent, e.ctrlKey ? '(with Ctrl)' : '');
            } else if (isColumnHeader) {
              e.preventDefault(); // Prevent default selection behavior
              const columnValue = target.textContent.trim();
              const colIndex = columnLabels.indexOf(columnValue);
              
              if (e.ctrlKey || e.metaKey) {
                console.log('Ctrl+click on column', columnValue);
                // Ctrl+click for multiple column selection
                setMultiSelectedRows(new Set()); // Clear row selections
                
                // If we currently have a single column selected (not multi), add it to multi-selection first
                if (multiSelectedColumns.size === 0 && lastClickTarget?.type === 'column' && 
                    selectedCells && selectedCells.start !== undefined && selectedCells.end !== undefined) {
                  const currentSingleColIndex = columnLabels.indexOf(lastClickTarget.value);
                  setMultiSelectedColumns(prev => {
                    const newSet = new Set([currentSingleColIndex]); // Start with currently selected column
                    if (newSet.has(colIndex)) {
                      newSet.delete(colIndex);
                      console.log('Deselected column', columnValue);
                    } else {
                      newSet.add(colIndex);
                      console.log('Selected column', columnValue);
                    }
                    console.log('Multi-column selection updated:', Array.from(newSet).map(c => columnLabels[c]));
                    return newSet;
                  });
                } else {
                  // Normal multi-selection toggle
                  setMultiSelectedColumns(prev => {
                    const newSet = new Set(prev);
                    if (newSet.has(colIndex)) {
                      newSet.delete(colIndex);
                      console.log('Deselected column', columnValue);
                    } else {
                      newSet.add(colIndex);
                      console.log('Selected column', columnValue);
                    }
                    console.log('Multi-column selection updated:', Array.from(newSet).map(c => columnLabels[c]));
                    return newSet;
                  });
                }
              } else {
                console.log('Regular click on column', columnValue);
                // Regular click - clear multi-selections and set single selection
                setMultiSelectedRows(new Set());
                setMultiSelectedColumns(new Set());
              }
              
              setLastClickTarget({ type: 'column', value: columnValue });
              console.log('Clicked on column header:', target.textContent, e.ctrlKey ? '(with Ctrl)' : '');
            }
          } else {
            // Clicked on cell or other element - clear multi-selections
            setMultiSelectedRows(new Set());
            setMultiSelectedColumns(new Set());
            setLastClickTarget({ type: 'cell' });
            console.log('Clicked on cell or other element');
          }
        }}
      >
        <Spreadsheet
          ref={spreadsheetRef}
          data={isSearching && filteredData !== null ? filteredData : data}
          onChange={handleDataChange}
          columnLabels={columnLabels}
          rowLabels={isSearching && filteredData !== null ? 
            Array.from(highlightedRows).sort((a, b) => a - b).map(row => (row + 1).toString()) : 
            rowLabels
          }
          onSelect={(selection) => {
            console.log('Selected cells:', selection);
            console.log('Selection type check:', {
              hasStart: selection?.start !== undefined,
              hasEnd: selection?.end !== undefined,
              hasRange: selection?.range !== undefined,
              isArray: Array.isArray(selection),
              keys: selection ? Object.keys(selection) : 'null'
            });
            setSelectedCells(selection);
          }}
        />
      </div>

      {/* Status Bar */}
      <div className="mt-4 text-sm text-gray-600 flex flex-wrap justify-between items-center p-3 bg-gray-50 rounded-lg border">
        <div className="flex flex-wrap gap-4">
          <span className="font-medium">
            📊 Dimensions: {isSearching && filteredData !== null ? filteredData.length : data.length} rows × {data[0]?.length || 0} columns
            {isSearching && filteredData !== null && (
              <span className="text-orange-600 ml-2">(filtered view)</span>
            )}
          </span>
          <span>
            🕒 History: {historyIndex + 1}/{history.length}
          </span>
          <span>
            💬 Comments: {data.flat().filter(cell => cell.comment && cell.comment.trim()).length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-green-600 font-medium">✅ Excel Compatible</span>
          {clipboardData && (
            <span className="text-blue-600">📋 Data in clipboard</span>
          )}
          {multiSelectedRows.size > 0 && (
            <span className="text-blue-600">🎯 {multiSelectedRows.size} rows selected</span>
          )}
          {multiSelectedColumns.size > 0 && (
            <span className="text-blue-600">🎯 {multiSelectedColumns.size} columns selected</span>
          )}
          {selectedCells && selectedCells.length > 0 && multiSelectedRows.size === 0 && multiSelectedColumns.size === 0 && (
            <span className="text-purple-600">🎯 {selectedCells.length} cells selected</span>
          )}
        </div>
      </div>

      {/* Comment Modal */}
      {showCommentModal && (
        <div className="comment-modal-overlay" onClick={cancelComment}>
          <div className="comment-modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4 text-gray-800">
              Cell Comment ({commentCell && `${columnLabels[commentCell.col]}${commentCell.row + 1}`})
            </h3>
            <textarea
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Enter your comment here..."
              className="w-full h-32 p-3 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
              autoFocus
            />
            <div className="flex justify-between items-center mt-6">
              <button
                onClick={deleteComment}
                className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200"
                disabled={!commentCell || !data[commentCell.row]?.[commentCell.col]?.comment}
              >
                🗑️ Delete Comment
              </button>
              <div className="flex gap-2">
                <button
                  onClick={cancelComment}
                  className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors duration-200"
                >
                  Cancel
                </button>
                <button
                  onClick={saveComment}
                  className="px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 transition-colors duration-200"
                >
                  💾 Save Comment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Comment Tooltip */}
      {hoveredCell && hoveredCell.comment && (
        <div 
          className="comment-tooltip"
          style={{
            left: hoveredCell.x,
            top: hoveredCell.y - 10,
            pointerEvents: 'none'
          }}
        >
          {hoveredCell.comment}
        </div>
      )}
    </div>
  );
};

export default ExcelSpreadsheet;
